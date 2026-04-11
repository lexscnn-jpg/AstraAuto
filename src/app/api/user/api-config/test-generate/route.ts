import { NextRequest, NextResponse } from 'next/server'
import { requireUserAuth, isErrorResponse } from '@/lib/api-auth'
import { apiHandler } from '@/lib/api-errors'
import { createImageGenerator, createVideoGenerator, createAudioGenerator } from '@/lib/generators/factory'
import { getProviderConfig, getProviderKey } from '@/lib/api-config'
import { generateMiniMaxMusic } from '@/lib/providers/minimax/music'

type TestType = 'image' | 'video' | 'audio' | 'music'

interface TestRequest {
  type: TestType
  provider: string
  modelId?: string
}

const IMAGE_TEST_PROMPT = 'A red apple on a white background, simple, clean'
const VIDEO_TEST_PROMPT = 'A gentle breeze blowing through grass'
const AUDIO_TEST_TEXT = 'Hello, this is a test of the speech synthesis system.'
const MUSIC_TEST_PROMPT = 'A calm and peaceful ambient melody'

export const POST = apiHandler(async (request: NextRequest) => {
  const authResult = await requireUserAuth()
  if (isErrorResponse(authResult)) return authResult
  const { session } = authResult
  const userId = session.user.id

  const body = (await request.json().catch(() => ({}))) as TestRequest
  const { type, provider, modelId } = body

  if (!type || !provider) {
    return NextResponse.json(
      { success: false, error: 'Missing required fields: type, provider' },
      { status: 400 },
    )
  }

  const validTypes: TestType[] = ['image', 'video', 'audio', 'music']
  if (!validTypes.includes(type)) {
    return NextResponse.json(
      { success: false, error: `Invalid type: ${type}` },
      { status: 400 },
    )
  }

  const startedAt = Date.now()

  try {
    const result = await runFunctionalTest({ type, provider, modelId, userId })
    const durationMs = Date.now() - startedAt
    return NextResponse.json({ success: true, durationMs, ...result })
  } catch (err) {
    const durationMs = Date.now() - startedAt
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ success: false, durationMs, error: message })
  }
})

async function runFunctionalTest(params: {
  type: TestType
  provider: string
  modelId?: string
  userId: string
}) {
  const { type, provider, modelId, userId } = params

  switch (type) {
    case 'image':
      return await testImageGeneration(userId, provider, modelId)
    case 'video':
      return await testVideoGeneration(userId, provider, modelId)
    case 'audio':
      return await testAudioGeneration(userId, provider, modelId)
    case 'music':
      return await testMusicGeneration(userId, provider)
    default:
      throw new Error(`Unsupported test type: ${type}`)
  }
}

async function testImageGeneration(userId: string, provider: string, modelId?: string) {
  const generator = createImageGenerator(provider, modelId)
  const result = await generator.generate({
    userId,
    prompt: IMAGE_TEST_PROMPT,
    options: { aspectRatio: '1:1', modelId },
  })

  if (!result.success) {
    throw new Error(result.error || 'Image generation failed')
  }

  return {
    detail: 'image_generated',
    preview: result.imageUrl || result.imageUrls?.[0] || undefined,
    async: result.async || false,
  }
}

async function testVideoGeneration(userId: string, provider: string, modelId?: string) {
  const generator = createVideoGenerator(provider)

  const providerKey = getProviderKey(provider).toLowerCase()
  const options: Record<string, unknown> = { modelId }
  if (providerKey === 'minimax' && modelId) {
    options.duration = 6
  }

  const placeholderImage = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=='
  // API易 Sora2 异步：文生视频不传 input_reference；1x1 占位图易被网关判为无效参数返回 400
  const imageUrl = providerKey === 'apiyi' || providerKey === 'openai-compatible' ? '' : placeholderImage

  const result = await generator.generate({
    userId,
    imageUrl,
    prompt: VIDEO_TEST_PROMPT,
    options,
  })

  if (!result.success) {
    throw new Error(result.error || 'Video generation failed')
  }

  return {
    detail: result.async ? 'video_task_submitted' : 'video_generated',
    async: result.async || false,
    taskId: result.requestId || result.externalId || undefined,
  }
}

async function testAudioGeneration(userId: string, provider: string, modelId?: string) {
  const generator = createAudioGenerator(provider)
  const result = await generator.generate({
    userId,
    text: AUDIO_TEST_TEXT,
    options: { modelId },
  })

  if (!result.success) {
    throw new Error(result.error || 'Audio generation failed')
  }

  return {
    detail: 'audio_generated',
    preview: result.audioUrl || undefined,
    async: result.async || false,
  }
}

async function testMusicGeneration(userId: string, provider: string) {
  const providerKey = getProviderKey(provider).toLowerCase()
  if (providerKey !== 'minimax') {
    throw new Error(`Music generation test is only supported for minimax provider, got: ${provider}`)
  }

  const { apiKey } = await getProviderConfig(userId, provider)
  const result = await generateMiniMaxMusic({
    prompt: MUSIC_TEST_PROMPT,
    model: 'music-2.5',
    isInstrumental: true,
    outputFormat: 'url',
  }, apiKey)

  if (!result.success) {
    throw new Error(result.error || 'Music generation failed')
  }

  return {
    detail: 'music_generated',
    preview: result.audioUrl || undefined,
    async: false,
  }
}
