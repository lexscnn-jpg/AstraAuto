import { GoogleGenAI, HarmBlockThreshold, HarmCategory } from '@google/genai'
import { getProviderConfig } from '@/lib/api-config'
import { getInternalBaseUrl } from '@/lib/env'
import { getImageBase64Cached } from '@/lib/image-cache'
import { BaseImageGenerator, type GenerateResult, type ImageGenerateParams } from '@/lib/generators/base'
import { setProxy } from '../../../../lib/prompts/proxy'

type ContentPart = { inlineData: { mimeType: string; data: string } } | { text: string }

function toAbsoluteUrlIfNeeded(value: string): string {
  if (!value.startsWith('/')) return value
  return `${getInternalBaseUrl()}${value}`
}

function parseDataUrl(value: string): { mimeType: string; base64: string } | null {
  const marker = ';base64,'
  const markerIndex = value.indexOf(marker)
  if (!value.startsWith('data:') || markerIndex === -1) return null
  const mimeType = value.slice(5, markerIndex)
  const base64 = value.slice(markerIndex + marker.length)
  if (!mimeType || !base64) return null
  return { mimeType, base64 }
}

async function toInlineData(imageSource: string): Promise<{ mimeType: string; data: string } | null> {
  const parsedDataUrl = parseDataUrl(imageSource)
  if (parsedDataUrl) return { mimeType: parsedDataUrl.mimeType, data: parsedDataUrl.base64 }
  if (imageSource.startsWith('http://') || imageSource.startsWith('https://') || imageSource.startsWith('/')) {
    const cachedDataUrl = await getImageBase64Cached(toAbsoluteUrlIfNeeded(imageSource))
    const parsedCachedDataUrl = parseDataUrl(cachedDataUrl)
    if (!parsedCachedDataUrl) return null
    return { mimeType: parsedCachedDataUrl.mimeType, data: parsedCachedDataUrl.base64 }
  }
  return { mimeType: 'image/png', data: imageSource }
}

/**
 * API易 uses OpenAI-format base URLs (e.g. https://api.apiyi.com/v1).
 * The Google GenAI SDK needs the root (e.g. https://api.apiyi.com) because
 * it appends /v1beta/models/... internally.
 */
function deriveGeminiBaseUrl(openaiBaseUrl: string): string {
  return openaiBaseUrl.replace(/\/v1\/?$/, '')
}

/**
 * API易 image generator.
 * Nano Banana 2 (gemini-3.1-flash-image-preview) uses Google Gemini native format
 * while the provider's base URL is OpenAI-compatible.
 */
export class ApiyiImageGenerator extends BaseImageGenerator {
  private readonly modelId?: string
  private readonly providerId?: string

  constructor(modelId?: string, providerId?: string) {
    super()
    this.modelId = modelId
    this.providerId = providerId
  }

  protected async doGenerate(params: ImageGenerateParams): Promise<GenerateResult> {
    const { userId, prompt, referenceImages = [], options = {} } = params
    const providerId = this.providerId || 'apiyi'
    const providerConfig = await getProviderConfig(userId, providerId)
    if (!providerConfig.baseUrl) {
      throw new Error(`PROVIDER_BASE_URL_MISSING: ${providerId}`)
    }
    await setProxy()

    const geminiBaseUrl = deriveGeminiBaseUrl(providerConfig.baseUrl)
    const ai = new GoogleGenAI({
      apiKey: providerConfig.apiKey,
      httpOptions: { baseUrl: geminiBaseUrl },
    })

    const { aspectRatio, resolution } = options as { aspectRatio?: string; resolution?: string }
    const parts: ContentPart[] = []
    for (const ref of referenceImages.slice(0, 14)) {
      const inlineData = await toInlineData(ref)
      if (!inlineData) throw new Error('APIYI_IMAGE_REFERENCE_INVALID: failed to parse reference image')
      parts.push({ inlineData })
    }
    parts.push({ text: prompt })

    const modelId = this.modelId || (options as { modelId?: string }).modelId || 'gemini-3.1-flash-image-preview'
    const response = await ai.models.generateContent({
      model: modelId,
      contents: [{ parts }],
      config: {
        responseModalities: ['IMAGE'],
        safetySettings: [
          { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
          { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
          { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
          { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
        ],
        ...((aspectRatio || resolution) ? {
          imageConfig: {
            ...(aspectRatio ? { aspectRatio } : {}),
            ...(resolution ? { imageSize: resolution } : {}),
          },
        } : {}),
      },
    })

    const candidate = response.candidates?.[0]
    const responseParts = candidate?.content?.parts || []
    for (const part of responseParts) {
      if (part.inlineData?.data) {
        const mimeType = part.inlineData.mimeType || 'image/png'
        return {
          success: true,
          imageBase64: part.inlineData.data,
          imageUrl: `data:${mimeType};base64,${part.inlineData.data}`,
        }
      }
    }

    const finishReason = candidate?.finishReason
    if (finishReason === 'IMAGE_SAFETY' || finishReason === 'SAFETY') {
      throw new Error('Content filtered by safety policy')
    }
    throw new Error('APIYI_IMAGE_EMPTY_RESPONSE: no image data returned')
  }
}
