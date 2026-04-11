const MINIMAX_VOICE_DESIGN_ENDPOINT = 'https://api.minimaxi.com/v1/voice_design'

export interface MiniMaxVoiceDesignInput {
  prompt: string
  previewText: string
  voiceId?: string
}

export interface MiniMaxVoiceDesignResult {
  success: boolean
  voiceId?: string
  audioHex?: string
  error?: string
  errorCode?: number
}

interface MiniMaxVoiceDesignResponse {
  voice_id?: string
  trial_audio?: string
  base_resp?: {
    status_code?: number
    status_msg?: string
  }
}

export async function createMiniMaxVoiceDesign(
  input: MiniMaxVoiceDesignInput,
  apiKey: string,
): Promise<MiniMaxVoiceDesignResult> {
  if (!apiKey?.trim()) {
    return { success: false, error: 'MINIMAX_API_KEY_REQUIRED' }
  }
  if (!input.prompt?.trim()) {
    return { success: false, error: 'MINIMAX_VOICE_DESIGN_PROMPT_REQUIRED' }
  }
  if (!input.previewText?.trim()) {
    return { success: false, error: 'MINIMAX_VOICE_DESIGN_PREVIEW_TEXT_REQUIRED' }
  }

  try {
    const body: Record<string, unknown> = {
      prompt: input.prompt.trim(),
      preview_text: input.previewText.trim(),
    }
    if (input.voiceId?.trim()) {
      body.voice_id = input.voiceId.trim()
    }

    const response = await fetch(MINIMAX_VOICE_DESIGN_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    })

    const data = (await response.json()) as MiniMaxVoiceDesignResponse

    if (data.base_resp?.status_code !== 0) {
      return {
        success: false,
        error: data.base_resp?.status_msg || `MINIMAX_VOICE_DESIGN_FAILED(${data.base_resp?.status_code})`,
        errorCode: data.base_resp?.status_code,
      }
    }

    if (!data.voice_id) {
      return { success: false, error: 'MINIMAX_VOICE_DESIGN_NO_VOICE_ID' }
    }

    return {
      success: true,
      voiceId: data.voice_id,
      audioHex: data.trial_audio,
    }
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'MINIMAX_VOICE_DESIGN_UNKNOWN_ERROR',
    }
  }
}
