import { createHash } from 'crypto'
import { NextRequest } from 'next/server'
import { requireProjectAuth, isErrorResponse } from '@/lib/api-auth'
import { apiHandler, ApiError } from '@/lib/api-errors'
import { TASK_TYPE, type TaskType } from '@/lib/task/types'
import { maybeSubmitLLMTask } from '@/lib/llm-observe/route-task'

export const runtime = 'nodejs'

const SD_ACTIONS: Record<string, { taskType: TaskType; targetType: string }> = {
  topic_selection: { taskType: TASK_TYPE.SD_TOPIC_SELECTION, targetType: 'ShortDramaSeriesPlan' },
  story_outline: { taskType: TASK_TYPE.SD_STORY_OUTLINE, targetType: 'ShortDramaSeriesPlan' },
  character_dev: { taskType: TASK_TYPE.SD_CHARACTER_DEV, targetType: 'ShortDramaSeriesPlan' },
  episode_directory: { taskType: TASK_TYPE.SD_EPISODE_DIRECTORY, targetType: 'ShortDramaSeriesPlan' },
  episode_script: { taskType: TASK_TYPE.SD_EPISODE_SCRIPT, targetType: 'ShortDramaEpisodeScript' },
  quality_review: { taskType: TASK_TYPE.SD_QUALITY_REVIEW, targetType: 'ShortDramaEpisodeScript' },
  compliance_check: { taskType: TASK_TYPE.SD_COMPLIANCE_CHECK, targetType: 'ShortDramaSeriesPlan' },
  overseas_adapt: { taskType: TASK_TYPE.SD_OVERSEAS_ADAPT, targetType: 'ShortDramaEpisodeScript' },
}

export const POST = apiHandler(async (
  request: NextRequest,
  context: { params: Promise<{ projectId: string }> },
) => {
  const { projectId } = await context.params
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const action = typeof body.action === 'string' ? body.action.trim() : ''

  const actionConfig = SD_ACTIONS[action]
  if (!actionConfig) {
    throw new ApiError('INVALID_PARAMS')
  }

  const authResult = await requireProjectAuth(projectId)
  if (isErrorResponse(authResult)) return authResult
  const { session } = authResult

  const targetId = typeof body.targetId === 'string' ? body.targetId.trim() : projectId

  const dedupeDigest = createHash('sha1')
    .update(`${session.user.id}:${projectId}:sd_${action}:${JSON.stringify(body)}`)
    .digest('hex')
    .slice(0, 16)

  const asyncTaskResponse = await maybeSubmitLLMTask({
    request,
    userId: session.user.id,
    projectId,
    type: actionConfig.taskType,
    targetType: actionConfig.targetType,
    targetId,
    routePath: `/api/novel-promotion/${projectId}/short-drama`,
    body: {
      ...body,
      displayMode: 'detail',
    },
    dedupeKey: `sd_${action}:${dedupeDigest}`,
    priority: 2,
  })
  if (asyncTaskResponse) return asyncTaskResponse

  throw new ApiError('INVALID_PARAMS')
})
