import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireProjectAuthLight, isErrorResponse } from '@/lib/api-auth'
import { apiHandler, ApiError, getRequestId } from '@/lib/api-errors'
import { submitTask } from '@/lib/task/submitter'
import { resolveRequiredTaskLocale } from '@/lib/task/resolve-locale'
import { TASK_TYPE } from '@/lib/task/types'
import { buildDefaultTaskBillingInfo } from '@/lib/billing'
import { BillingOperationError } from '@/lib/billing/errors'
import { hasPanelVideoOutput } from '@/lib/task/has-output'
import { withTaskUiPayload } from '@/lib/task/ui-payload'
import { parseModelKeyStrict, type CapabilityValue } from '@/lib/model-config-contract'
import {
  resolveBuiltinCapabilitiesByModelKey,
} from '@/lib/model-capabilities/lookup'
import { resolveBuiltinPricing } from '@/lib/model-pricing/lookup'
import { resolveProjectModelCapabilityGenerationOptions } from '@/lib/config-service'

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function toVideoRuntimeSelections(value: unknown): Record<string, CapabilityValue> {
  if (!isRecord(value)) return {}
  const selections: Record<string, CapabilityValue> = {}
  for (const [field, raw] of Object.entries(value)) {
    if (field === 'aspectRatio') continue
    if (typeof raw === 'string' || typeof raw === 'number' || typeof raw === 'boolean') {
      selections[field] = raw
    }
  }
  return selections
}

function resolveVideoGenerationMode(payload: unknown): 'normal' | 'firstlastframe' {
  if (!isRecord(payload)) return 'normal'
  return isRecord(payload.firstLastFrame) ? 'firstlastframe' : 'normal'
}

function isSeedance2Model(modelKey: string): boolean {
  const parsed = parseModelKeyStrict(modelKey)
  if (!parsed) return false
  return parsed.provider === 'ark'
    && (
      parsed.modelId === 'doubao-seedance-2-0-260128'
      || parsed.modelId === 'doubao-seedance-2-0-fast-260128'
    )
}

// ---------------------------------------------------------------------------
// 智能 FL 配对：基于场景连贯性评分决定是否配对
// ---------------------------------------------------------------------------

type BatchPanel = {
  id: string
  storyboardId: string
  panelIndex: number
  location: string | null
  characters: string | null
  sceneType: string | null
  shotType: string | null
  description: string | null
  videoPrompt: string | null
  firstLastFramePrompt: string | null
}

/**
 * 解析 characters JSON 字段，返回角色名列表
 */
function parseCharacterNames(raw: string | null): string[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      return parsed
        .map((c: any) => (typeof c === 'string' ? c : c?.name || ''))
        .filter(Boolean)
    }
    return []
  } catch {
    return []
  }
}

/**
 * 判断两个面板是否适合做首尾帧配对。
 * 评分维度：
 *  - 同 storyboard（必须）
 *  - 面板连续（panelIndex 差 1）
 *  - 场景/地点一致
 *  - 角色重叠
 *  - 避免跨场景类型（如从"对话"跳到"动作"可以配，但同样都是特写就没必要）
 */
function shouldPairAsFirstLastFrame(current: BatchPanel, next: BatchPanel): boolean {
  // 硬性条件：必须同属一个 storyboard
  if (current.storyboardId !== next.storyboardId) return false

  // 硬性条件：必须是相邻面板
  if (next.panelIndex !== current.panelIndex + 1) return false

  // 软性评分
  let score = 0

  // 同场景地点 +3
  if (current.location && next.location && current.location === next.location) {
    score += 3
  }

  // 角色重叠 +2（至少有1个共同角色）
  const currentChars = parseCharacterNames(current.characters)
  const nextChars = parseCharacterNames(next.characters)
  if (currentChars.length > 0 && nextChars.length > 0) {
    const overlap = currentChars.some(c => nextChars.includes(c))
    if (overlap) score += 2
  }

  // 同场景类型（sceneType）+1
  if (current.sceneType && next.sceneType && current.sceneType === next.sceneType) {
    score += 1
  }

  // 即使评分=0，只要同storyboard+连续面板，FL仍然有价值（角色一致性）
  // 评分主要用于未来的跳跃配对优化，当前保守策略：连续面板全部配对
  return true
}

/**
 * 为 FL 配对自动生成过渡 prompt。
 * 格式：首帧描述 → 过渡动作 → 尾帧描述
 * 让 VEO 理解两帧之间应该发生什么。
 */
function buildAutoFlPrompt(first: BatchPanel, last: BatchPanel): string {
  const firstDesc = first.videoPrompt || first.description || ''
  const lastDesc = last.videoPrompt || last.description || ''

  if (!firstDesc && !lastDesc) return ''
  if (!lastDesc) return firstDesc
  if (!firstDesc) return lastDesc

  // 检测场景是否变化
  const sameLocation = first.location && last.location && first.location === last.location

  // 构造过渡描述
  if (sameLocation) {
    // 同场景：强调动作连续性
    return `${firstDesc}。镜头自然过渡：${lastDesc}`
  } else {
    // 跨场景：强调空间转换
    return `${firstDesc}。场景转换至：${lastDesc}`
  }
}

function resolveVideoModelKeyFromPayload(payload: Record<string, unknown>): string | null {
  const firstLast = isRecord(payload.firstLastFrame) ? payload.firstLastFrame : null
  if (firstLast && typeof firstLast.flModel === 'string' && parseModelKeyStrict(firstLast.flModel)) {
    return firstLast.flModel
  }
  if (typeof payload.videoModel === 'string' && parseModelKeyStrict(payload.videoModel)) {
    return payload.videoModel
  }
  return null
}

function requireVideoModelKeyFromPayload(payload: unknown): string {
  if (!isRecord(payload) || typeof payload.videoModel !== 'string' || !parseModelKeyStrict(payload.videoModel)) {
    throw new ApiError('INVALID_PARAMS', {
      code: 'VIDEO_MODEL_REQUIRED',
      field: 'videoModel',
    })
  }
  return payload.videoModel
}

function validateFirstLastFrameModel(input: unknown) {
  if (input === undefined || input === null) return
  if (!isRecord(input)) {
    throw new ApiError('INVALID_PARAMS', {
      code: 'FIRSTLASTFRAME_PAYLOAD_INVALID',
      field: 'firstLastFrame',
    })
  }

  const flModel = input.flModel
  if (typeof flModel !== 'string' || !parseModelKeyStrict(flModel)) {
    throw new ApiError('INVALID_PARAMS', {
      code: 'FIRSTLASTFRAME_MODEL_INVALID',
      field: 'firstLastFrame.flModel',
    })
  }

  const capabilities = resolveBuiltinCapabilitiesByModelKey('video', flModel)
  if (capabilities?.video?.firstlastframe !== true) {
    throw new ApiError('INVALID_PARAMS', {
      code: 'FIRSTLASTFRAME_MODEL_UNSUPPORTED',
      field: 'firstLastFrame.flModel',
    })
  }
}

async function validateVideoCapabilityCombination(input: {
  payload: unknown
  projectId: string
  userId: string
}) {
  const payload = input.payload
  if (!isRecord(payload)) return
  const modelKey = resolveVideoModelKeyFromPayload(payload)
  if (!modelKey) return

  // Skip validation for models not in the built-in capability catalog
  const builtinCaps = resolveBuiltinCapabilitiesByModelKey('video', modelKey)
  if (!builtinCaps) return

  const runtimeSelections = toVideoRuntimeSelections(payload.generationOptions)
  runtimeSelections.generationMode = resolveVideoGenerationMode(payload)

  let resolvedOptions: Record<string, CapabilityValue>
  try {
    resolvedOptions = await resolveProjectModelCapabilityGenerationOptions({
      projectId: input.projectId,
      userId: input.userId,
      modelType: 'video',
      modelKey,
      runtimeSelections,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new ApiError('INVALID_PARAMS', {
      code: 'VIDEO_CAPABILITY_COMBINATION_UNSUPPORTED',
      field: 'generationOptions',
      details: {
        model: modelKey,
        selections: runtimeSelections,
        message,
      },
    })
  }

  const resolution = resolveBuiltinPricing({
    apiType: 'video',
    model: modelKey,
    selections: {
      ...resolvedOptions,
      ...(isSeedance2Model(modelKey) ? { containsVideoInput: false } : {}),
    },
  })
  if (resolution.status === 'missing_capability_match') {
    throw new ApiError('INVALID_PARAMS', {
      code: 'VIDEO_CAPABILITY_COMBINATION_UNSUPPORTED',
      field: 'generationOptions',
      details: {
        model: modelKey,
        selections: resolvedOptions,
      },
    })
  }
}

function buildVideoPanelBillingInfoOrThrow(payload: unknown) {
  try {
    return buildDefaultTaskBillingInfo(TASK_TYPE.VIDEO_PANEL, isRecord(payload) ? payload : null)
  } catch (error) {
    if (
      error instanceof BillingOperationError
      && (
        error.code === 'BILLING_UNKNOWN_VIDEO_CAPABILITY_COMBINATION'
        || error.code === 'BILLING_UNKNOWN_VIDEO_RESOLUTION'
      )
    ) {
      throw new ApiError('INVALID_PARAMS', {
        code: 'VIDEO_CAPABILITY_COMBINATION_UNSUPPORTED',
        field: 'generationOptions',
      })
    }
    // Model not in built-in pricing catalog — allow task to proceed;
    // actual billing will be resolved downstream where billing mode is checked.
    if (
      error instanceof BillingOperationError
      && error.code === 'BILLING_UNKNOWN_MODEL'
    ) {
      return null
    }
    throw error
  }
}

export const POST = apiHandler(async (
  request: NextRequest,
  context: { params: Promise<{ projectId: string }> },
) => {
  const { projectId } = await context.params

  const authResult = await requireProjectAuthLight(projectId)
  if (isErrorResponse(authResult)) return authResult
  const { session } = authResult

  const body = await request.json()
  requireVideoModelKeyFromPayload(body)
  const locale = resolveRequiredTaskLocale(request, body)
  const isBatch = body?.all === true

  validateFirstLastFrameModel(body?.firstLastFrame)
  await validateVideoCapabilityCombination({
    payload: body,
    projectId,
    userId: session.user.id,
  })

  if (isBatch) {
    const episodeId = body?.episodeId
    if (!episodeId) {
      throw new ApiError('INVALID_PARAMS')
    }

    // 查询面板时包含元数据，用于智能 FL 配对和 prompt 自动生成
    const panels = await prisma.novelPromotionPanel.findMany({
      where: {
        storyboard: { episodeId },
        imageUrl: { not: null },
        OR: [
          { videoUrl: null },
          { videoUrl: '' },
        ],
      },
      select: {
        id: true,
        storyboardId: true,
        panelIndex: true,
        // 用于智能 FL 配对评分
        location: true,
        characters: true,
        sceneType: true,
        shotType: true,
        // 用于自动生成过渡 prompt
        description: true,
        videoPrompt: true,
        firstLastFramePrompt: true,
      },
      orderBy: [
        { storyboardId: 'asc' },
        { panelIndex: 'asc' },
      ],
    })

    if (panels.length === 0) {
      return NextResponse.json({ tasks: [], total: 0 })
    }

    const tasksData = []
    const bodyRec = body as Record<string, unknown>
    const isFlEnabled = isRecord(bodyRec?.firstLastFrame) && typeof bodyRec.firstLastFrame.flModel === 'string'

    for (let i = 0; i < panels.length; i++) {
      const panel = panels[i]
      const nextPanel = panels[i + 1]
      let finalPayload: any = body

      if (isFlEnabled && nextPanel && shouldPairAsFirstLastFrame(panel, nextPanel)) {
        // 自动生成过渡 prompt（如果用户未手动指定）
        const flPayloadBase = bodyRec.firstLastFrame as Record<string, unknown>
        const hasUserCustomPrompt = typeof flPayloadBase?.customPrompt === 'string' && flPayloadBase.customPrompt.trim()

        finalPayload = {
          ...bodyRec,
          firstLastFrame: {
            ...flPayloadBase,
            lastFrameStoryboardId: nextPanel.storyboardId,
            lastFramePanelIndex: nextPanel.panelIndex,
            // 无用户手动 prompt 且面板无已保存 FL prompt 时，自动生成过渡描述
            ...(!hasUserCustomPrompt && !panel.firstLastFramePrompt
              ? { customPrompt: buildAutoFlPrompt(panel, nextPanel) }
              : {}),
          },
        }
        i++ // SKIP next panel since it is now paired
      }

      tasksData.push({ panel, finalPayload })
    }

    const results = await Promise.all(
      tasksData.map(async ({ panel, finalPayload }) =>
        submitTask({
          userId: session.user.id,
          locale,
          requestId: getRequestId(request),
          projectId,
          episodeId,
          type: TASK_TYPE.VIDEO_PANEL,
          targetType: 'NovelPromotionPanel',
          targetId: panel.id,
          payload: withTaskUiPayload(finalPayload, {
            hasOutputAtStart: await hasPanelVideoOutput(panel.id),
          }),
          dedupeKey: `video_panel:${panel.id}`,
          billingInfo: buildVideoPanelBillingInfoOrThrow(finalPayload),
        }),
      ),
    )

    return NextResponse.json({ tasks: results, total: panels.length })
  }

  const storyboardId = body?.storyboardId
  const panelIndex = body?.panelIndex
  if (!storyboardId || panelIndex === undefined) {
    throw new ApiError('INVALID_PARAMS')
  }

  const panel = await prisma.novelPromotionPanel.findFirst({
    where: { storyboardId, panelIndex: Number(panelIndex) },
    select: { id: true },
  })

  if (!panel) {
    throw new ApiError('NOT_FOUND')
  }

  const result = await submitTask({
    userId: session.user.id,
    locale,
    requestId: getRequestId(request),
    projectId,
    type: TASK_TYPE.VIDEO_PANEL,
    targetType: 'NovelPromotionPanel',
    targetId: panel.id,
    payload: withTaskUiPayload(body, {
      hasOutputAtStart: await hasPanelVideoOutput(panel.id),
    }),
    dedupeKey: `video_panel:${panel.id}`,
    billingInfo: buildVideoPanelBillingInfoOrThrow(body),
  })

  return NextResponse.json(result)
})
