import type { UnifiedErrorCode } from './codes'

/* eslint-disable @typescript-eslint/no-require-imports */
const ERROR_MESSAGES: Record<string, Record<string, string>> = {
  zh: require('../../../../messages/zh/errors.json'),
  en: require('../../../../messages/en/errors.json'),
}
/* eslint-enable @typescript-eslint/no-require-imports */

function detectLocale(): string {
  if (typeof window === 'undefined') return 'zh'
  const match = window.location.pathname.match(/^\/(zh|en)/)
  return match?.[1] ?? 'zh'
}

export function getUserMessageByCode(code: UnifiedErrorCode, locale?: string): string {
  const resolved = locale || detectLocale()
  return ERROR_MESSAGES[resolved]?.[code] || ERROR_MESSAGES['zh'][code] || code
}
