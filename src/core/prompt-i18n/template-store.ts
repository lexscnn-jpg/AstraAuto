import fs from 'fs'
import path from 'path'
import { PROMPT_CATALOG } from './catalog'
import type { PromptId } from './prompt-ids'
import type { PromptLocale } from './types'
import { PromptI18nError } from './errors'
import { getUserPromptOverride } from './user-overrides'

const templateCache = new Map<string, string>()

function buildCacheKey(promptId: PromptId, locale: PromptLocale) {
  return `${promptId}:${locale}`
}

function getFileTemplate(promptId: PromptId, locale: PromptLocale): string {
  const entry = PROMPT_CATALOG[promptId]
  if (!entry) {
    throw new PromptI18nError(
      'PROMPT_ID_UNREGISTERED',
      promptId,
      `Prompt is not registered: ${promptId}`,
    )
  }

  const cacheKey = buildCacheKey(promptId, locale)
  const cached = templateCache.get(cacheKey)
  if (cached) return cached

  const filePath = path.join(process.cwd(), 'lib', 'prompts', `${entry.pathStem}.${locale}.txt`)
  let template = ''
  try {
    template = fs.readFileSync(filePath, 'utf-8')
  } catch {
    throw new PromptI18nError(
      'PROMPT_TEMPLATE_NOT_FOUND',
      promptId,
      `Prompt template not found: ${filePath}`,
      { filePath, locale },
    )
  }

  templateCache.set(cacheKey, template)
  return template
}

/**
 * 同步版本（backward-compatible），不支持用户覆写。
 * 已有的无 userId 调用点继续使用此签名。
 */
export function getPromptTemplate(promptId: PromptId, locale: PromptLocale): string {
  return getFileTemplate(promptId, locale)
}

/**
 * 异步版本：优先读取用户级覆写（user override），回退到文件模板。
 */
export async function getPromptTemplateWithOverrides(
  promptId: PromptId,
  locale: PromptLocale,
  userId?: string,
): Promise<string> {
  if (userId) {
    const override = await getUserPromptOverride(userId, promptId, locale)
    if (override) return override
  }
  return getFileTemplate(promptId, locale)
}

export { getFileTemplate }
