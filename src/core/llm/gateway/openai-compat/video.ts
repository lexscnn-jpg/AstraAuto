import { normalizeToBase64ForGeneration } from '@/lib/media/outbound-image'
import type { GenerateResult } from '@/lib/generators/base'
import type { OpenAICompatVideoRequest } from '../types'
import { createOpenAICompatClient, parseDataUrl, resolveOpenAICompatClientConfig } from './common'
import { toFile } from 'openai'

type OpenAIVideoSize = '720x1280' | '1280x720' | '1024x1792' | '1792x1024'
type OpenAIVideoSeconds = '4' | '8' | '10' | '12' | '15'
type OpenAIVideoAspectRatio =
  | '16:9'
  | '9:16'
  | '4:3'
  | '3:4'
  | '3:2'
  | '2:3'
  | '21:9'
  | '9:21'
  | '1:1'
  | 'auto'

const OPENAI_COMPAT_VIDEO_OPTION_KEYS = new Set([
  'provider',
  'modelId',
  'modelKey',
  'duration',
  'resolution',
  'aspectRatio',
  'aspect_ratio',
  'size',
  'generateAudio',
  'generationMode',
])

function assertAllowedOptions(options: Record<string, unknown>) {
  for (const [key, value] of Object.entries(options)) {
    if (value === undefined) continue
    if (!OPENAI_COMPAT_VIDEO_OPTION_KEYS.has(key)) {
      throw new Error(`OPENAI_COMPAT_VIDEO_OPTION_UNSUPPORTED: ${key}`)
    }
  }
}

function normalizeDuration(value: unknown): OpenAIVideoSeconds | undefined {
  if (value === 4 || value === '4') return '4'
  if (value === 8 || value === '8') return '8'
  if (value === 10 || value === '10') return '10'
  if (value === 12 || value === '12') return '12'
  if (value === 15 || value === '15') return '15'
  if (value === undefined) return undefined
  throw new Error(`OPENAI_COMPAT_VIDEO_DURATION_UNSUPPORTED: ${String(value)}`)
}

function normalizeAspectRatio(value: unknown): OpenAIVideoAspectRatio | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string') {
    throw new Error(`OPENAI_COMPAT_VIDEO_ASPECT_RATIO_UNSUPPORTED: ${String(value)}`)
  }
  const trimmed = value.trim()
  if (!trimmed) return undefined
  if (
    trimmed === '16:9'
    || trimmed === '9:16'
    || trimmed === '4:3'
    || trimmed === '3:4'
    || trimmed === '3:2'
    || trimmed === '2:3'
    || trimmed === '21:9'
    || trimmed === '9:21'
    || trimmed === '1:1'
    || trimmed === 'auto'
  ) {
    return trimmed
  }
  throw new Error(`OPENAI_COMPAT_VIDEO_ASPECT_RATIO_UNSUPPORTED: ${trimmed}`)
}

function resolveAspectRatio(options: Record<string, unknown>): OpenAIVideoAspectRatio | undefined {
  const aspectRatio = normalizeAspectRatio(options.aspectRatio)
  const aspectRatioAlt = normalizeAspectRatio(options.aspect_ratio)
  if (aspectRatio && aspectRatioAlt && aspectRatio !== aspectRatioAlt) {
    throw new Error('OPENAI_COMPAT_VIDEO_ASPECT_RATIO_CONFLICT: aspectRatio and aspect_ratio must match')
  }
  return aspectRatio || aspectRatioAlt
}

function normalizeModel(value: unknown): string {
  if (value === undefined || value === null || value === '') return 'sora-2'
  if (typeof value !== 'string') {
    throw new Error(`OPENAI_COMPAT_VIDEO_MODEL_INVALID: ${String(value)}`)
  }
  const trimmed = value.trim()
  if (!trimmed) {
    throw new Error('OPENAI_COMPAT_VIDEO_MODEL_INVALID: empty model id')
  }
  return trimmed
}

function resolveSizeOrientation(aspectRatio: OpenAIVideoAspectRatio | undefined): 'portrait' | 'landscape' {
  if (
    aspectRatio === '9:16'
    || aspectRatio === '3:4'
    || aspectRatio === '2:3'
    || aspectRatio === '9:21'
  ) {
    return 'portrait'
  }
  return 'landscape'
}

function normalizeSize(value: unknown, aspectRatio: OpenAIVideoAspectRatio | undefined): OpenAIVideoSize | undefined {
  if (value === '720x1280' || value === '1280x720' || value === '1024x1792' || value === '1792x1024') {
    return value
  }

  const orientation = resolveSizeOrientation(aspectRatio)
  if (value === '720p') {
    return orientation === 'portrait' ? '720x1280' : '1280x720'
  }
  if (value === '1080p') {
    return orientation === 'portrait' ? '1024x1792' : '1792x1024'
  }
  if (value === undefined) return undefined
  throw new Error(`OPENAI_COMPAT_VIDEO_SIZE_UNSUPPORTED: ${String(value)}`)
}

function resolveFinalSize(options: Record<string, unknown>): OpenAIVideoSize | undefined {
  const aspectRatio = resolveAspectRatio(options)
  const normalizedSize = options.size === undefined ? undefined : normalizeSize(options.size, aspectRatio)
  const normalizedResolution = options.resolution === undefined ? undefined : normalizeSize(options.resolution, aspectRatio)
  if (normalizedSize && normalizedResolution && normalizedSize !== normalizedResolution) {
    throw new Error('OPENAI_COMPAT_VIDEO_SIZE_CONFLICT: size and resolution must match')
  }
  return normalizedSize || normalizedResolution
}

interface Sora2VariantParams {
  model: string
  size: OpenAIVideoSize
  seconds: OpenAIVideoSeconds
}

const SORA2_VARIANTS: Record<string, Sora2VariantParams> = {
  'sora-2':                     { model: 'sora-2', size: '720x1280',  seconds: '10' },
  'sora_video2':                { model: 'sora-2', size: '720x1280',  seconds: '10' },
  'sora_video2-landscape':      { model: 'sora-2', size: '1280x720',  seconds: '10' },
  'sora_video2-15s':            { model: 'sora-2', size: '720x1280',  seconds: '15' },
  'sora_video2-landscape-15s':  { model: 'sora-2', size: '1280x720',  seconds: '15' },
}

function resolveSora2Variant(modelId: string): Sora2VariantParams | null {
  return SORA2_VARIANTS[modelId] ?? null
}

function encodeProviderId(providerId: string): string {
  return Buffer.from(providerId, 'utf8').toString('base64url')
}

async function toUploadFileFromImageUrl(imageUrl: string): Promise<File> {
  const base64DataUrl = imageUrl.startsWith('data:') ? imageUrl : await normalizeToBase64ForGeneration(imageUrl)
  const parsed = parseDataUrl(base64DataUrl)
  if (!parsed) {
    throw new Error('OPENAI_COMPAT_VIDEO_INPUT_REFERENCE_INVALID')
  }
  const bytes = Buffer.from(parsed.base64, 'base64')
  return await toFile(bytes, 'input-reference.png', { type: parsed.mimeType })
}

export async function generateVideoViaOpenAICompat(request: OpenAICompatVideoRequest): Promise<GenerateResult> {
  const {
    userId,
    providerId,
    modelId,
    imageUrl,
    prompt,
    options = {},
  } = request

  assertAllowedOptions(options)
  const config = await resolveOpenAICompatClientConfig(userId, providerId)
  const client = createOpenAICompatClient(config)

  const rawModelId = normalizeModel(modelId || options.modelId)
  const sora2 = resolveSora2Variant(rawModelId)

  const selectedModelId = sora2 ? sora2.model : rawModelId
  const seconds = sora2 ? sora2.seconds : normalizeDuration(options.duration)
  const size = sora2 ? sora2.size : resolveFinalSize(options)

  const trimmedPrompt = prompt.trim()
  if (!trimmedPrompt) {
    throw new Error('OPENAI_COMPAT_VIDEO_PROMPT_REQUIRED')
  }

  const inputReference = await toUploadFileFromImageUrl(imageUrl)
  const response = await client.videos.create({
    prompt: trimmedPrompt,
    model: selectedModelId,
    ...(seconds ? { seconds } : {}),
    ...(size ? { size } : {}),
    input_reference: inputReference,
  } as Parameters<typeof client.videos.create>[0])

  if (!response.id || typeof response.id !== 'string') {
    throw new Error('OPENAI_COMPAT_VIDEO_CREATE_INVALID_RESPONSE: missing video id')
  }

  const providerToken = encodeProviderId(config.providerId)
  return {
    success: true,
    async: true,
    requestId: response.id,
    externalId: `OPENAI:VIDEO:${providerToken}:${response.id}`,
  }
}
