export type ModelGatewayRoute = 'official' | 'openai-compat'

export type CompatibleProviderKey = 'openai-compatible'

export type OpenAICompatImageProfile = CompatibleProviderKey

export type OpenAICompatVideoProfile = 'openai-compatible'

export interface OpenAICompatClientConfig {
  providerId: string
  baseUrl: string
  apiKey: string
}

export interface OpenAICompatImageRequest {
  userId: string
  providerId: string
  modelId?: string
  prompt: string
  referenceImages?: string[]
  options?: Record<string, unknown>
  profile: OpenAICompatImageProfile
  template?: import('@/lib/openai-compat-media-template').OpenAICompatMediaTemplate
  modelKey?: string
}

export interface OpenAICompatVideoRequest {
  userId: string
  providerId: string
  modelId?: string
  /** 省略或空字符串时走文生视频（multipart 不传 input_reference），与 API易 / OpenAI 文档一致 */
  imageUrl?: string
  prompt: string
  options?: Record<string, unknown>
  profile: OpenAICompatVideoProfile
  template?: import('@/lib/openai-compat-media-template').OpenAICompatMediaTemplate
  modelKey?: string
}

export interface OpenAICompatChatRequest {
  userId: string
  providerId: string
  modelId: string
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>
  temperature: number
}
