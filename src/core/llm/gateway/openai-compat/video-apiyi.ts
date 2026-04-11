import type { GenerateResult } from '@/lib/generators/base'
import type { OpenAICompatClientConfig } from '../types'

const ERROR_BODY_MAX = 2000

function videosCreateUrl(baseUrl: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/videos`
}

function encodeProviderId(providerId: string): string {
  return Buffer.from(providerId, 'utf8').toString('base64url')
}

// ---------------------------------------------------------------------------
// VEO 3.1 异步创建
// ---------------------------------------------------------------------------

export function isApiyiVeoModel(modelId: string): boolean {
  return modelId.startsWith('veo-3.1')
}

/**
 * 判断 VEO 模型是否为 -fl（帧转视频）变体。
 * 命名规则：veo-3.1[-landscape][-fast|-relaxed][-fl][-hd|-4k]
 * -fl 可能出现在模型名中间（如 veo-3.1-fl-4k），不一定在末尾。
 */
function isVeoFrameModel(modelId: string): boolean {
  return /\bfl\b/.test(modelId.replace(/[-.]/g, ' '))
}

/**
 * 将 VEO 模型名自动升级为 -fl（帧转视频）变体。
 * APIYI 的 VEO 图生视频只支持 -fl 模型，非 -fl 模型只能文生视频。
 * 分镜管线中每个 panel 都有图片，必须走 -fl 才能保持人物一致性。
 *
 * 命名规则：veo-3.1[-landscape][-fast|-relaxed][-fl][-hd|-4k]
 * -fl 必须插在 -hd / -4k 之前，而不是追加在末尾。
 *
 * 例：veo-3.1-fast       → veo-3.1-fast-fl
 *     veo-3.1-landscape   → veo-3.1-landscape-fl
 *     veo-3.1-fast-4k     → veo-3.1-fast-fl-4k
 *     veo-3.1-landscape-hd → veo-3.1-landscape-fl-hd
 */
function ensureFlModel(model: string): string {
  if (isVeoFrameModel(model)) return model
  // 在 -hd 或 -4k 后缀之前插入 -fl
  const suffixMatch = model.match(/-(hd|4k)$/)
  if (suffixMatch) {
    return `${model.slice(0, suffixMatch.index)}-fl${suffixMatch[0]}`
  }
  return `${model}-fl`
}

/**
 * API易 VEO 3.1 异步创建：POST /v1/videos。
 * 文生视频 → JSON body；帧转视频（-fl 模型 + 图片）→ multipart/form-data。
 *
 * ⚠️ APIYI VEO 接口特性（与 Google 直连不同）：
 *   - 宽高比通过模型名控制（-landscape），无 aspect_ratio 参数
 *   - 音频自动包含，无 generate_audio 参数
 *   - 时长固定 8 秒，无 duration 参数
 *   - 图生视频必须使用 -fl 模型 + multipart/form-data
 *
 * @see https://docs.apiyi.com/api-capabilities/veo/async-api
 */
export async function submitApiyiVeoVideoCreate(params: {
  config: OpenAICompatClientConfig
  model: string
  prompt: string
  aspectRatio?: string
  inputReference?: File | Blob
  lastFrameInputReference?: File | Blob
}): Promise<GenerateResult> {
  const { config, prompt, inputReference, lastFrameInputReference, aspectRatio } = params
  let model = params.model
  const url = videosCreateUrl(config.baseUrl)

  // APIYI VEO 宽高比通过模型名控制，不是参数
  // 检测到横屏比例但模型名不含 -landscape 时自动修正
  const isLandscapeRatio = aspectRatio === '16:9' || aspectRatio === '3:2' || aspectRatio === '21:9'
  if (isLandscapeRatio && !model.includes('-landscape')) {
    // 在 veo-3.1 后插入 -landscape，保留后续后缀（-fast, -fl）
    model = model.replace('veo-3.1', 'veo-3.1-landscape')
  }

  // 有图片输入时自动升级到 -fl 模型（帧转视频）
  // 分镜管线的视频生成一定有 panel 图片，必须走 -fl 才能保持人物一致性
  if (inputReference) {
    model = ensureFlModel(model)
  }

  const useFrameMode = isVeoFrameModel(model) && inputReference

  let response: Response
  if (useFrameMode) {
    const form = new FormData()
    form.append('model', model)
    form.append('prompt', prompt)
    const fileName = inputReference instanceof File && inputReference.name
      ? inputReference.name
      : 'input-reference.png'
    form.append('input_reference', inputReference, fileName)
    if (lastFrameInputReference) {
      const lastFrameName = lastFrameInputReference instanceof File && lastFrameInputReference.name
        ? lastFrameInputReference.name
        : 'last-frame-reference.png'
      form.append('input_reference', lastFrameInputReference, lastFrameName)
    }
    response = await fetch(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: form,
    })
  } else {
    // 无图片 → 文生视频（JSON），只传 prompt + model
    response = await fetch(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt, model }),
    })
  }

  const requestIdHeader = response.headers.get('x-request-id')
  const rawText = await response.text()

  if (!response.ok) {
    const snippet = rawText.length > ERROR_BODY_MAX
      ? `${rawText.slice(0, ERROR_BODY_MAX)}…`
      : rawText
    const parts = [
      `HTTP ${response.status}`,
      snippet ? `body: ${snippet}` : 'body: (empty)',
      requestIdHeader ? `x-request-id: ${requestIdHeader}` : '',
    ].filter(Boolean)
    throw new Error(`APIYI_VIDEO_CREATE_FAILED: ${parts.join(' | ')}`)
  }

  let payload: unknown
  try {
    payload = rawText ? JSON.parse(rawText) : null
  } catch {
    throw new Error(`APIYI_VIDEO_CREATE_INVALID_JSON: ${rawText.slice(0, 500)}`)
  }

  const id = typeof payload === 'object' && payload !== null && 'id' in payload
    && typeof (payload as { id: unknown }).id === 'string'
    ? (payload as { id: string }).id.trim()
    : ''

  if (!id) {
    throw new Error(`APIYI_VIDEO_CREATE_INVALID_RESPONSE: missing id | ${rawText.slice(0, 500)}`)
  }

  const providerToken = encodeProviderId(config.providerId)
  return {
    success: true,
    async: true,
    requestId: id,
    externalId: `OPENAI:VIDEO:${providerToken}:${id}`,
  }
}
