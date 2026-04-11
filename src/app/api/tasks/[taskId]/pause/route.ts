import { NextRequest, NextResponse } from 'next/server'
import { apiHandler, ApiError } from '@/lib/api-errors'
import { isErrorResponse, requireUserAuth } from '@/lib/api-auth'
import { getTaskById } from '@/lib/task/service'
import { prisma } from '@/lib/prisma'
import { publishTaskEvent } from '@/lib/task/publisher'
import { TASK_EVENT_TYPE } from '@/lib/task/types'

export const POST = apiHandler(async (
  _request: NextRequest,
  context: { params: Promise<{ taskId: string }> },
) => {
  const authResult = await requireUserAuth()
  if (isErrorResponse(authResult)) return authResult
  const { session } = authResult
  const { taskId } = await context.params

  const task = await getTaskById(taskId)
  if (!task || task.userId !== session.user.id) {
    throw new ApiError('NOT_FOUND')
  }

  if (task.status !== 'processing' && task.status !== 'queued') {
    throw new ApiError('INVALID_PARAMS', { message: 'Task is not running' })
  }

  await prisma.task.update({
    where: { id: taskId },
    data: { status: 'paused' },
  })

  await publishTaskEvent({
    taskId,
    projectId: task.projectId,
    userId: task.userId,
    type: TASK_EVENT_TYPE.PAUSED,
    taskType: task.type,
    targetType: task.targetType,
    targetId: task.targetId,
    episodeId: task.episodeId || null,
    payload: { stage: 'paused', message: 'Task paused by user' },
    persist: false,
  })

  return NextResponse.json({ success: true })
})
