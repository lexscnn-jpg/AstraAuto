import { NextRequest, NextResponse } from 'next/server'
import { apiHandler, ApiError } from '@/lib/api-errors'
import { isErrorResponse, requireUserAuth } from '@/lib/api-auth'
import { getTaskById } from '@/lib/task/service'
import { prisma } from '@/lib/prisma'
import { TASK_STATUS, type TaskType } from '@/lib/task/types'
import { addTaskJob } from '@/lib/task/queues'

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

  if (task.status !== 'paused') {
    throw new ApiError('INVALID_PARAMS', { message: 'Task is not paused' })
  }

  const meta = (task.payload && typeof task.payload === 'object') ? task.payload as Record<string, unknown> : {}
  const checkpoint = meta.checkpoint || null

  await prisma.task.update({
    where: { id: taskId },
    data: { status: TASK_STATUS.QUEUED },
  })

  await addTaskJob({
    taskId: task.id,
    type: task.type as TaskType,
    locale: (meta.locale as 'zh' | 'en') || 'zh',
    projectId: task.projectId,
    episodeId: task.episodeId || null,
    targetType: task.targetType,
    targetId: task.targetId,
    payload: { ...meta, checkpoint },
    userId: task.userId,
  })

  return NextResponse.json({ success: true })
})
