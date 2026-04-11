const MINIMAX_MUSIC_ENDPOINT = 'https://api.minimaxi.com/v1/music_generation'

export interface MiniMaxMusicInput {
  model?: string
  prompt: string
  lyrics?: string
  isInstrumental?: boolean
  lyricsOptimizer?: boolean
  outputFormat?: 'url' | 'hex'
}

export interface MiniMaxMusicResult {
  success: boolean
  audioData?: Buffer
  audioUrl?: string
  durationMs?: number
  sampleRate?: number
  error?: string
  errorCode?: number
}

interface MiniMaxMusicResponse {
  data?: {
    audio?: string
    status?: number
  }
  extra_info?: {
    music_duration?: number
    music_sample_rate?: number
    music_size?: number
  }
  base_resp?: {
    status_code?: number
    status_msg?: string
  }
}

export async function generateMiniMaxMusic(
  input: MiniMaxMusicInput,
  apiKey: string,
): Promise<MiniMaxMusicResult> {
  if (!apiKey?.trim()) {
    return { success: false, error: 'MINIMAX_API_KEY_REQUIRED' }
  }
  if (!input.prompt?.trim() && !input.lyrics?.trim()) {
    return { success: false, error: 'MINIMAX_MUSIC_PROMPT_OR_LYRICS_REQUIRED' }
  }

  const model = input.model?.trim() || 'music-2.5'
  const outputFormat = input.outputFormat || 'url'

  try {
    const body: Record<string, unknown> = {
      model,
      stream: false,
      output_format: outputFormat,
      audio_setting: {
        sample_rate: 44100,
        bitrate: 256000,
        format: 'mp3',
      },
    }

    if (input.prompt?.trim()) {
      body.prompt = input.prompt.trim()
    }
    if (input.lyrics?.trim()) {
      body.lyrics = input.lyrics.trim()
    }
    if (input.isInstrumental) {
      body.is_instrumental = true
    }
    if (input.lyricsOptimizer) {
      body.lyrics_optimizer = true
    }

    const response = await fetch(MINIMAX_MUSIC_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(300_000),
    })

    const data = (await response.json()) as MiniMaxMusicResponse

    if (data.base_resp?.status_code !== 0) {
      return {
        success: false,
        error: data.base_resp?.status_msg || `MINIMAX_MUSIC_FAILED(${data.base_resp?.status_code})`,
        errorCode: data.base_resp?.status_code,
      }
    }

    const audioRaw = data.data?.audio
    if (!audioRaw) {
      return { success: false, error: 'MINIMAX_MUSIC_AUDIO_MISSING' }
    }

    if (outputFormat === 'url') {
      return {
        success: true,
        audioUrl: audioRaw,
        durationMs: data.extra_info?.music_duration,
        sampleRate: data.extra_info?.music_sample_rate,
      }
    }

    return {
      success: true,
      audioData: Buffer.from(audioRaw, 'hex'),
      durationMs: data.extra_info?.music_duration,
      sampleRate: data.extra_info?.music_sample_rate,
    }
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'MINIMAX_MUSIC_UNKNOWN_ERROR',
    }
  }
}
