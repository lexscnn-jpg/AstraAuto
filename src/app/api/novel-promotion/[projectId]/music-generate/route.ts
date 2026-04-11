import { createHash } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { requireProjectAuthLight, isErrorResponse } from '@/lib/api-auth'
import { apiHandler, ApiError, getRequestId } from '@/lib/api-errors'
import { submitTask } from '@/lib/task/submitter'
import { resolveRequiredTaskLocale } from '@/lib/task/resolve-locale'
import { TASK_TYPE } from '@/lib/task/types'
import { buildDefaultTaskBillingInfo } from '@/lib/billing'

export const POST = apiHandler(async (
  request: NextRequest,
  context: { params: Promise<{ projectId: string }> },
) => {
  const { projectId } = await context.params

  const authResult = await requireProjectAuthLight(projectId)
  if (isErrorResponse(authResult)) return authResult
  const { session } = authResult

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const locale = resolveRequiredTaskLocale(request, body)
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : ''
  const lyrics = typeof body.lyrics === 'string' ? body.lyrics.trim() : ''
  const isInstrumental = body.isInstrumental === true
  const model = typeof body.model === 'string' ? body.model.trim() : 'music-2.5'

  if (!prompt && !lyrics) {
    throw new ApiError('INVALID_PARAMS')
  }

  const digest = createHash('sha1')
    .update(`${session.user.id}:${projectId}:${prompt}:${lyrics}:${isInstrumental}`)
    .digest('hex')
    .slice(0, 16)

  const payload = {
    prompt,
    lyrics,
    isInstrumental,
    model,
    displayMode: 'detail' as const,
  }

  const result = await submitTask({
    userId: session.user.id,
    locale,
    requestId: getRequestId(request),
    projectId,
    type: TASK_TYPE.MUSIC_GENERATE,
    targetType: 'NovelPromotionProject',
    targetId: projectId,
    payload,
    dedupeKey: `${TASK_TYPE.MUSIC_GENERATE}:${digest}`,
    billingInfo: buildDefaultTaskBillingInfo(TASK_TYPE.MUSIC_GENERATE, payload),
  })

  return NextResponse.json(result)
})
