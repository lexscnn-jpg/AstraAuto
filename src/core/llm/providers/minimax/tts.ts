const MINIMAX_TTS_ENDPOINT = 'https://api.minimaxi.com/v1/t2a_v2'
const MINIMAX_TTS_MAX_CHARS = 10000

export interface MiniMaxTTSInput {
  text: string
  voiceId: string
  modelId?: string
  speed?: number
  vol?: number
  pitch?: number
  emotion?: string
  languageBoost?: string
}

export interface MiniMaxTTSResult {
  success: boolean
  audioData?: Buffer
  audioDuration?: number
  characters?: number
  error?: string
}

interface MiniMaxTTSResponse {
  data?: {
    audio?: string
    status?: number
  }
  extra_info?: {
    audio_length?: number
    audio_sample_rate?: number
    audio_size?: number
    usage_characters?: number
  }
  base_resp?: {
    status_code?: number
    status_msg?: string
  }
}

function hexToBuffer(hex: string): Buffer {
  return Buffer.from(hex, 'hex')
}

export async function synthesizeWithMiniMaxTTS(
  input: MiniMaxTTSInput,
  apiKey: string,
): Promise<MiniMaxTTSResult> {
  const text = input.text?.trim()
  const voiceId = input.voiceId?.trim()
  const modelId = input.modelId?.trim() || 'speech-2.8-hd'

  if (!apiKey?.trim()) {
    return { success: false, error: 'MINIMAX_API_KEY_REQUIRED' }
  }
  if (!text) {
    return { success: false, error: 'MINIMAX_TTS_TEXT_REQUIRED' }
  }
  if (!voiceId) {
    return { success: false, error: 'MINIMAX_TTS_VOICE_ID_REQUIRED' }
  }
  if (text.length > MINIMAX_TTS_MAX_CHARS) {
    return { success: false, error: `MINIMAX_TTS_TEXT_TOO_LONG(${text.length}>${MINIMAX_TTS_MAX_CHARS})` }
  }

  try {
    const body: Record<string, unknown> = {
      model: modelId,
      text,
      stream: false,
      output_format: 'hex',
      voice_setting: {
        voice_id: voiceId,
        speed: input.speed ?? 1.0,
        vol: input.vol ?? 1.0,
        pitch: input.pitch ?? 0,
        ...(input.emotion ? { emotion: input.emotion } : {}),
      },
      audio_setting: {
        sample_rate: 32000,
        bitrate: 128000,
        format: 'wav',
        channel: 1,
      },
    }

    if (input.languageBoost) {
      body.language_boost = input.languageBoost
    }

    const response = await fetch(MINIMAX_TTS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    })

    const data = (await response.json()) as MiniMaxTTSResponse

    if (data.base_resp?.status_code !== 0) {
      const code = data.base_resp?.status_code ?? response.status
      const msg = data.base_resp?.status_msg || 'unknown error'
      return { success: false, error: `MINIMAX_TTS_FAILED(${code}): ${msg}` }
    }

    const audioHex = data.data?.audio
    if (!audioHex) {
      return { success: false, error: 'MINIMAX_TTS_AUDIO_MISSING' }
    }

    const audioBuffer = hexToBuffer(audioHex)
    return {
      success: true,
      audioData: audioBuffer,
      audioDuration: data.extra_info?.audio_length,
      characters: data.extra_info?.usage_characters,
    }
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'MINIMAX_TTS_UNKNOWN_ERROR',
    }
  }
}
