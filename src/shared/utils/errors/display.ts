import { resolveUnifiedErrorCode } from './codes'
import { getUserMessageByCode } from './user-messages'
import { normalizeAnyError } from './normalize'

/** 从原始错误消息中提取面向用户的关键细节 */
function extractProviderDetail(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null
  // 优先从 JSON 体中提取 "message" 字段（ARK / OpenRouter / 多数 OpenAI 兼容 API）
  const jsonMatch = raw.match(/\{.*"message"\s*:\s*"([^"]+)"/)
  if (jsonMatch?.[1]) return jsonMatch[1]
  // 兜底：移除内部前缀如 "[ARK Image] 图片生成失败: " ，保留核心描述
  const cleaned = raw
    .replace(/^\[[\w\s]+\]\s*/g, '')           // [ARK Image]
    .replace(/^[\w\s]+失败:\s*/g, '')           // 图片生成失败:
    .replace(/^\d{3}\s*-\s*/g, '')              // 400 -
    .trim()
  return cleaned || null
}

export function resolveErrorDisplay(input?: {
  code?: string | null
  message?: string | null
} | null, locale: string = 'zh') {
  if (!input) return null
  if (!input.code && !input.message) return null

  const code = resolveUnifiedErrorCode(input.code)
  if (code && code !== 'INTERNAL_ERROR') {
    const userMessage = getUserMessageByCode(code, locale)
    if (code === 'VIDEO_API_FORMAT_UNSUPPORTED') {
      return {
        code,
        message: userMessage,
      }
    }
    const detail = extractProviderDetail(input.message)
    return {
      code,
      message: detail ? `${userMessage}\n${detail}` : userMessage,
    }
  }

  const normalized = normalizeAnyError(
    { code: input.code || undefined, message: input.message || undefined },
    { context: 'api' },
  )
  if (normalized?.code) {
    const userMessage = getUserMessageByCode(normalized.code, locale)
    const detail = extractProviderDetail(input.message)
    return {
      code: normalized.code,
      message: detail ? `${userMessage}\n${detail}` : userMessage,
    }
  }

  return null
}
