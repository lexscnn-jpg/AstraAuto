import { createScopedLogger } from '@/lib/logging/core'
import { NextRequest, NextResponse } from 'next/server'
import { apiHandler, getRequestId } from '@/lib/api-errors'
import { getProjectChannel } from '@/lib/task/publisher'
import { isErrorResponse, requireUserAuth } from '@/lib/api-auth'
import { TASK_EVENT_TYPE, TASK_SSE_EVENT_TYPE, type SSEEvent } from '@/lib/task/types'
import { getSharedSubscriber } from '@/lib/sse/shared-subscriber'
import { prisma } from '@/lib/prisma'
import { coerceTaskIntent } from '@/lib/task/intent'

const ACTIVE_STATUSES = ['queued', 'processing', 'paused'] as const
const PROJECT_POLL_INTERVAL = 30_000
const HEARTBEAT_INTERVAL = 15_000

function formatSSE(event: SSEEvent) {
  const dataLine = `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`
  if (typeof event.id === 'string' && /^\d+$/.test(event.id)) {
    return `id: ${event.id}\n${dataLine}`
  }
  return dataLine
}

function formatHeartbeat() {
  return `event: heartbeat\ndata: {"ts":"${new Date().toISOString()}"}\n\n`
}

function asObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

async function listGlobalActiveSnapshot(userId: string, limit = 500) {
  const rows = await prisma.task.findMany({
    where: {
      userId,
      status: { in: [...ACTIVE_STATUSES] },
    },
    orderBy: { updatedAt: 'desc' },
    take: limit,
    select: {
      id: true,
      projectId: true,
      type: true,
      targetType: true,
      targetId: true,
      episodeId: true,
      userId: true,
      status: true,
      progress: true,
      payload: true,
      updatedAt: true,
    },
  })

  return rows.map((row): SSEEvent => {
    const payload = asObject(row.payload)
    const payloadUi = asObject(payload?.ui)
    const lifecycleType =
      row.status === 'queued'
        ? TASK_EVENT_TYPE.CREATED
        : row.status === 'paused'
          ? TASK_EVENT_TYPE.PAUSED
          : TASK_EVENT_TYPE.PROCESSING
    const eventPayload: Record<string, unknown> = {
      ...(payload || {}),
      lifecycleType,
      intent: coerceTaskIntent(payloadUi?.intent ?? payload?.intent, row.type),
      progress: typeof row.progress === 'number' ? row.progress : null,
    }

    return {
      id: `snapshot:${row.id}:${row.updatedAt.getTime()}`,
      type: TASK_SSE_EVENT_TYPE.LIFECYCLE,
      taskId: row.id,
      projectId: row.projectId,
      userId: row.userId,
      ts: row.updatedAt.toISOString(),
      taskType: row.type,
      targetType: row.targetType,
      targetId: row.targetId,
      episodeId: row.episodeId,
      payload: eventPayload,
    }
  })
}

async function getActiveProjectIds(userId: string): Promise<Set<string>> {
  const rows = await prisma.task.findMany({
    where: {
      userId,
      status: { in: [...ACTIVE_STATUSES] },
    },
    distinct: ['projectId'],
    select: { projectId: true },
  })
  return new Set(rows.map((r) => r.projectId))
}

export const GET = apiHandler(async (request: NextRequest) => {
  const authResult = await requireUserAuth()
  if (isErrorResponse(authResult)) return authResult
  const { session } = authResult

  const userId = session.user.id
  const sharedSubscriber = getSharedSubscriber()
  const requestId = getRequestId(request)
  const encoder = new TextEncoder()
  const signal = request.signal
  let closeStream: (() => Promise<void>) | null = null

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false
      let heartbeatTimer: ReturnType<typeof setInterval> | null = null
      let pollTimer: ReturnType<typeof setInterval> | null = null
      const unsubscribers = new Map<string, () => Promise<void>>()
      const subscribedChannels = new Set<string>()

      const logger = createScopedLogger({
        module: 'sse',
        action: 'sse.global.stream',
        requestId: requestId || undefined,
        userId,
      })
      logger.info({
        action: 'sse.global.connect',
        message: 'global sse connection established',
      })

      const safeEnqueue = (chunk: string) => {
        if (closed) return
        controller.enqueue(encoder.encode(chunk))
      }

      const close = async () => {
        if (closed) return
        closed = true
        for (const unsub of unsubscribers.values()) {
          try { await unsub() } catch {}
        }
        unsubscribers.clear()
        subscribedChannels.clear()
        logger.info({
          action: 'sse.global.disconnect',
          message: 'global sse connection closed',
        })
        if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null }
        if (pollTimer) { clearInterval(pollTimer); pollTimer = null }
        try { controller.close() } catch {}
      }
      closeStream = close

      signal.addEventListener('abort', () => { void close() })

      const subscribeToChannel = async (channel: string) => {
        if (closed || subscribedChannels.has(channel)) return
        subscribedChannels.add(channel)
        const unsub = await sharedSubscriber.addChannelListener(channel, (message) => {
          try {
            const event = JSON.parse(message) as SSEEvent
            if (event.userId === userId) {
              safeEnqueue(formatSSE(event))
            }
          } catch {
            safeEnqueue(`data: ${message}\n\n`)
          }
        })
        unsubscribers.set(channel, unsub)
      }

      const snapshotEvents = await listGlobalActiveSnapshot(userId)
      logger.info({
        action: 'sse.global.active_snapshot',
        message: 'global sse active snapshot sent',
        details: { count: snapshotEvents.length },
      })
      for (const event of snapshotEvents) {
        safeEnqueue(formatSSE(event))
      }

      const initialProjectIds = await getActiveProjectIds(userId)
      for (const pid of initialProjectIds) {
        await subscribeToChannel(getProjectChannel(pid))
      }

      pollTimer = setInterval(async () => {
        if (closed) return
        try {
          const currentIds = await getActiveProjectIds(userId)
          for (const pid of currentIds) {
            const channel = getProjectChannel(pid)
            if (!subscribedChannels.has(channel)) {
              await subscribeToChannel(channel)
            }
          }
        } catch {}
      }, PROJECT_POLL_INTERVAL)

      heartbeatTimer = setInterval(() => safeEnqueue(formatHeartbeat()), HEARTBEAT_INTERVAL)
    },
    cancel() {
      void closeStream?.()
    },
  })

  return new NextResponse(stream as unknown as BodyInit, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  })
})
