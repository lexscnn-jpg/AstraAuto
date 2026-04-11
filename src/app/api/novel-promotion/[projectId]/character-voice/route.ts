import { logInfo as _ulogInfo } from '@/lib/logging/core'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { uploadObject, generateUniqueKey, getSignedUrl } from '@/lib/storage'
import { requireProjectAuthLight, isErrorResponse } from '@/lib/api-auth'
import { apiHandler, ApiError } from '@/lib/api-errors'

/**
 * PATCH /api/novel-promotion/[projectId]/character-voice
 * 更新角色的配音音色设置
 * Body: { characterId, voiceType, voiceId, customVoiceUrl }
 */
export const PATCH = apiHandler(async (
  request: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) => {
  const { projectId } = await context.params

  // 🔐 统一权限验证
  const authResult = await requireProjectAuthLight(projectId)
  if (isErrorResponse(authResult)) return authResult

  const body = await request.json()
  const { characterId, voiceType, voiceId, customVoiceUrl } = body

  if (!characterId) {
    throw new ApiError('INVALID_PARAMS')
  }

  // 更新角色音色设置
  const character = await prisma.novelPromotionCharacter.update({
    where: { id: characterId },
    data: {
      voiceType: voiceType || null,
      voiceId: voiceId || null,
      customVoiceUrl: customVoiceUrl || null
    }
  })

  return NextResponse.json({ success: true, character })
})

/**
 * POST /api/novel-promotion/[projectId]/character-voice
 * 上传自定义音色音频 或 保存 AI 设计的声音
 * FormData: { characterId, file } - 文件上传
 * JSON: { characterId, voiceDesign: { voiceId, audioBase64 } } - AI 声音设计
 */
export const POST = apiHandler(async (
  request: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) => {
  const { projectId } = await context.params

  // 🔐 统一权限验证
  const authResult = await requireProjectAuthLight(projectId)
  if (isErrorResponse(authResult)) return authResult

  const contentType = request.headers.get('content-type') || ''

  // 处理 JSON 请求（AI 声音设计 或 系统音色选择）
  if (contentType.includes('application/json')) {
    const body = await request.json()
    const characterId = body.characterId as string | undefined
    const voiceId = (body.voiceDesign?.voiceId ?? body.voiceId) as string | undefined
    const audioBase64 = (body.voiceDesign?.audioBase64 ?? body.audioBase64) as string | undefined

    if (!characterId || !voiceId) {
      throw new ApiError('INVALID_PARAMS')
    }

    if (audioBase64) {
      const audioBuffer = Buffer.from(audioBase64, 'base64')
      const key = generateUniqueKey(`custom-${characterId}`, 'wav', projectId, 'audio')
      const cosUrl = await uploadObject(audioBuffer, key)

      const character = await prisma.novelPromotionCharacter.update({
        where: { id: characterId },
        data: {
          voiceType: 'qwen-designed',
          voiceId: voiceId,
          customVoiceUrl: cosUrl
        }
      })

      _ulogInfo(`Character ${characterId} AI-designed voice saved: ${cosUrl}, voiceId: ${voiceId}`)
      const signedAudioUrl = getSignedUrl(cosUrl, 7200)

      return NextResponse.json({
        success: true,
        audioUrl: signedAudioUrl,
        character: { ...character, customVoiceUrl: signedAudioUrl }
      })
    }

    const character = await prisma.novelPromotionCharacter.update({
      where: { id: characterId },
      data: {
        voiceType: 'minimax-system',
        voiceId: voiceId,
        customVoiceUrl: null
      }
    })

    _ulogInfo(`Character ${characterId} minimax-system voice set: ${voiceId}`)

    return NextResponse.json({
      success: true,
      character: { ...character }
    })
  }

  // 处理 FormData 请求（文件上传）
  const formData = await request.formData()
  const file = formData.get('file') as File
  const characterId = formData.get('characterId') as string

  if (!file || !characterId) {
    throw new ApiError('INVALID_PARAMS')
  }

  // 验证文件类型
  const allowedTypes = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/m4a', 'audio/x-m4a']
  if (!allowedTypes.includes(file.type) && !file.name.match(/\.(mp3|wav|ogg|m4a)$/i)) {
    throw new ApiError('INVALID_PARAMS')
  }

  // 读取文件
  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  // 获取文件扩展名
  const ext = file.name.split('.').pop()?.toLowerCase() || 'mp3'

  // 上传到COS
  const key = generateUniqueKey(`custom-${characterId}`, ext, projectId, 'audio')
  const audioUrl = await uploadObject(buffer, key)

  // 更新角色音色设置为自定义
  const character = await prisma.novelPromotionCharacter.update({
    where: { id: characterId },
    data: {
      voiceType: 'uploaded',
      voiceId: null,
      customVoiceUrl: audioUrl
    }
  })

  _ulogInfo(`Character ${characterId} voice uploaded: ${audioUrl}`)

  // 返回签名URL，以便前端可以立即播放
  const signedAudioUrl = getSignedUrl(audioUrl, 7200)

  return NextResponse.json({
    success: true,
    audioUrl: signedAudioUrl,
    character: {
      ...character,
      customVoiceUrl: signedAudioUrl // 返回签名URL给前端
    }
  })
})
