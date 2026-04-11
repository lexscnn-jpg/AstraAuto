import { prisma } from '@/lib/prisma'
import type { PromptId } from './prompt-ids'
import type { PromptLocale } from './types'

type OverrideMap = Record<string, string>

interface CacheEntry {
  data: OverrideMap
  expiresAt: number
}

const CACHE_TTL_MS = 5 * 60 * 1000
const cache = new Map<string, CacheEntry>()

function buildOverrideKey(promptId: PromptId, locale: PromptLocale): string {
  return `${promptId}:${locale}`
}

async function loadOverridesFromDB(userId: string): Promise<OverrideMap> {
  const pref = await prisma.userPreference.findUnique({
    where: { userId },
    select: { promptOverrides: true },
  })
  if (!pref?.promptOverrides) return {}
  try {
    const parsed = JSON.parse(pref.promptOverrides)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {}
    return parsed as OverrideMap
  } catch {
    return {}
  }
}

export async function getUserPromptOverrides(userId: string): Promise<OverrideMap> {
  const cached = cache.get(userId)
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data
  }
  const data = await loadOverridesFromDB(userId)
  cache.set(userId, { data, expiresAt: Date.now() + CACHE_TTL_MS })
  return data
}

export async function getUserPromptOverride(
  userId: string,
  promptId: PromptId,
  locale: PromptLocale,
): Promise<string | null> {
  const overrides = await getUserPromptOverrides(userId)
  const key = buildOverrideKey(promptId, locale)
  const value = overrides[key]
  return typeof value === 'string' && value.trim() ? value : null
}

export function invalidateUserPromptOverrides(userId: string): void {
  cache.delete(userId)
}

export { buildOverrideKey }
