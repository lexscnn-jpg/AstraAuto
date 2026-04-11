import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireUserAuth, isErrorResponse } from '@/lib/api-auth'
import { apiHandler, ApiError } from '@/lib/api-errors'
import {
  PROMPT_IDS,
  PROMPT_CATALOG,
  invalidateUserPromptOverrides,
  type PromptId,
} from '@/lib/prompt-i18n'

type PromptGroupId =
  | 'storyCreation'
  | 'storyToScript'
  | 'scriptToStoryboard'
  | 'editingHelpers'
  | 'shortDrama'

interface PromptMeta {
  promptId: PromptId
  group: PromptGroupId
  labelZh: string
  labelEn: string
  variableKeys: readonly string[]
}

const PROMPT_META: PromptMeta[] = [
  { promptId: PROMPT_IDS.NP_AI_STORY_OUTLINE, group: 'storyCreation', labelZh: 'AI 故事大纲', labelEn: 'AI Story Outline', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_AI_STORY_OUTLINE].variableKeys },
  { promptId: PROMPT_IDS.NP_AI_STORY_EXPAND, group: 'storyCreation', labelZh: 'AI 故事扩写', labelEn: 'AI Story Expand', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_AI_STORY_EXPAND].variableKeys },

  { promptId: PROMPT_IDS.NP_AGENT_CHARACTER_PROFILE, group: 'storyToScript', labelZh: '角色分析', labelEn: 'Character Analysis', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_AGENT_CHARACTER_PROFILE].variableKeys },
  { promptId: PROMPT_IDS.NP_SELECT_LOCATION, group: 'storyToScript', labelZh: '场景识别', labelEn: 'Location Selection', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_SELECT_LOCATION].variableKeys },
  { promptId: PROMPT_IDS.NP_SELECT_PROP, group: 'storyToScript', labelZh: '道具识别', labelEn: 'Prop Selection', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_SELECT_PROP].variableKeys },
  { promptId: PROMPT_IDS.NP_AGENT_CLIP, group: 'storyToScript', labelZh: '片段切割', labelEn: 'Clip Detection', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_AGENT_CLIP].variableKeys },
  { promptId: PROMPT_IDS.NP_SCREENPLAY_CONVERSION, group: 'storyToScript', labelZh: '剧本转换', labelEn: 'Screenplay Conversion', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_SCREENPLAY_CONVERSION].variableKeys },

  { promptId: PROMPT_IDS.NP_AGENT_STORYBOARD_PLAN, group: 'scriptToStoryboard', labelZh: '分镜规划 Phase 1', labelEn: 'Storyboard Plan Phase 1', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_AGENT_STORYBOARD_PLAN].variableKeys },
  { promptId: PROMPT_IDS.NP_AGENT_CINEMATOGRAPHER, group: 'scriptToStoryboard', labelZh: '摄影指导 Phase 2', labelEn: 'Cinematographer Phase 2', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_AGENT_CINEMATOGRAPHER].variableKeys },
  { promptId: PROMPT_IDS.NP_AGENT_ACTING_DIRECTION, group: 'scriptToStoryboard', labelZh: '表演指导 Phase 2', labelEn: 'Acting Direction Phase 2', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_AGENT_ACTING_DIRECTION].variableKeys },
  { promptId: PROMPT_IDS.NP_AGENT_STORYBOARD_DETAIL, group: 'scriptToStoryboard', labelZh: '分镜细节 Phase 3', labelEn: 'Storyboard Detail Phase 3', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_AGENT_STORYBOARD_DETAIL].variableKeys },
  { promptId: PROMPT_IDS.NP_VOICE_ANALYSIS, group: 'scriptToStoryboard', labelZh: '台词分析', labelEn: 'Voice Analysis', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_VOICE_ANALYSIS].variableKeys },
  { promptId: PROMPT_IDS.NP_AGENT_CHARACTER_VISUAL, group: 'scriptToStoryboard', labelZh: '角色视觉描述', labelEn: 'Character Visual', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_AGENT_CHARACTER_VISUAL].variableKeys },

  { promptId: PROMPT_IDS.NP_EPISODE_SPLIT, group: 'editingHelpers', labelZh: '章节拆分', labelEn: 'Episode Split', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_EPISODE_SPLIT].variableKeys },
  { promptId: PROMPT_IDS.NP_CHARACTER_CREATE, group: 'editingHelpers', labelZh: '角色创建', labelEn: 'Character Create', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_CHARACTER_CREATE].variableKeys },
  { promptId: PROMPT_IDS.NP_CHARACTER_MODIFY, group: 'editingHelpers', labelZh: '角色修改', labelEn: 'Character Modify', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_CHARACTER_MODIFY].variableKeys },
  { promptId: PROMPT_IDS.NP_CHARACTER_REGENERATE, group: 'editingHelpers', labelZh: '角色重生成', labelEn: 'Character Regenerate', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_CHARACTER_REGENERATE].variableKeys },
  { promptId: PROMPT_IDS.NP_CHARACTER_DESCRIPTION_UPDATE, group: 'editingHelpers', labelZh: '角色描述更新', labelEn: 'Character Description Update', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_CHARACTER_DESCRIPTION_UPDATE].variableKeys },
  { promptId: PROMPT_IDS.NP_LOCATION_CREATE, group: 'editingHelpers', labelZh: '场景创建', labelEn: 'Location Create', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_LOCATION_CREATE].variableKeys },
  { promptId: PROMPT_IDS.NP_LOCATION_MODIFY, group: 'editingHelpers', labelZh: '场景修改', labelEn: 'Location Modify', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_LOCATION_MODIFY].variableKeys },
  { promptId: PROMPT_IDS.NP_LOCATION_REGENERATE, group: 'editingHelpers', labelZh: '场景重生成', labelEn: 'Location Regenerate', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_LOCATION_REGENERATE].variableKeys },
  { promptId: PROMPT_IDS.NP_LOCATION_DESCRIPTION_UPDATE, group: 'editingHelpers', labelZh: '场景描述更新', labelEn: 'Location Description Update', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_LOCATION_DESCRIPTION_UPDATE].variableKeys },
  { promptId: PROMPT_IDS.NP_PROP_DESCRIPTION_UPDATE, group: 'editingHelpers', labelZh: '道具描述更新', labelEn: 'Prop Description Update', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_PROP_DESCRIPTION_UPDATE].variableKeys },
  { promptId: PROMPT_IDS.NP_IMAGE_PROMPT_MODIFY, group: 'editingHelpers', labelZh: '图像提示修改', labelEn: 'Image Prompt Modify', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_IMAGE_PROMPT_MODIFY].variableKeys },
  { promptId: PROMPT_IDS.NP_STORYBOARD_EDIT, group: 'editingHelpers', labelZh: '分镜编辑', labelEn: 'Storyboard Edit', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_STORYBOARD_EDIT].variableKeys },
  { promptId: PROMPT_IDS.NP_AGENT_STORYBOARD_INSERT, group: 'editingHelpers', labelZh: '分镜插入', labelEn: 'Storyboard Insert', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_AGENT_STORYBOARD_INSERT].variableKeys },
  { promptId: PROMPT_IDS.NP_AGENT_SHOT_VARIANT_ANALYSIS, group: 'editingHelpers', labelZh: '镜头变体分析', labelEn: 'Shot Variant Analysis', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_AGENT_SHOT_VARIANT_ANALYSIS].variableKeys },
  { promptId: PROMPT_IDS.NP_AGENT_SHOT_VARIANT_GENERATE, group: 'editingHelpers', labelZh: '镜头变体生成', labelEn: 'Shot Variant Generate', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_AGENT_SHOT_VARIANT_GENERATE].variableKeys },
  { promptId: PROMPT_IDS.NP_SINGLE_PANEL_IMAGE, group: 'editingHelpers', labelZh: '单面板图像提示', labelEn: 'Single Panel Image', variableKeys: PROMPT_CATALOG[PROMPT_IDS.NP_SINGLE_PANEL_IMAGE].variableKeys },
  { promptId: PROMPT_IDS.CHARACTER_IMAGE_TO_DESCRIPTION, group: 'editingHelpers', labelZh: '图片转描述', labelEn: 'Image to Description', variableKeys: PROMPT_CATALOG[PROMPT_IDS.CHARACTER_IMAGE_TO_DESCRIPTION].variableKeys },
  { promptId: PROMPT_IDS.CHARACTER_REFERENCE_TO_SHEET, group: 'editingHelpers', labelZh: '参考图转角色', labelEn: 'Reference to Character', variableKeys: PROMPT_CATALOG[PROMPT_IDS.CHARACTER_REFERENCE_TO_SHEET].variableKeys },

  { promptId: PROMPT_IDS.SD_TOPIC_SELECTION, group: 'shortDrama', labelZh: '选题立项', labelEn: 'Topic Selection', variableKeys: PROMPT_CATALOG[PROMPT_IDS.SD_TOPIC_SELECTION].variableKeys },
  { promptId: PROMPT_IDS.SD_STORY_OUTLINE, group: 'shortDrama', labelZh: '故事大纲', labelEn: 'Story Outline', variableKeys: PROMPT_CATALOG[PROMPT_IDS.SD_STORY_OUTLINE].variableKeys },
  { promptId: PROMPT_IDS.SD_CHARACTER_DEV, group: 'shortDrama', labelZh: '角色开发', labelEn: 'Character Dev', variableKeys: PROMPT_CATALOG[PROMPT_IDS.SD_CHARACTER_DEV].variableKeys },
  { promptId: PROMPT_IDS.SD_EPISODE_DIRECTORY, group: 'shortDrama', labelZh: '分集目录', labelEn: 'Episode Directory', variableKeys: PROMPT_CATALOG[PROMPT_IDS.SD_EPISODE_DIRECTORY].variableKeys },
  { promptId: PROMPT_IDS.SD_EPISODE_SCRIPT, group: 'shortDrama', labelZh: '分集剧本', labelEn: 'Episode Script', variableKeys: PROMPT_CATALOG[PROMPT_IDS.SD_EPISODE_SCRIPT].variableKeys },
  { promptId: PROMPT_IDS.SD_QUALITY_REVIEW, group: 'shortDrama', labelZh: '质量审核', labelEn: 'Quality Review', variableKeys: PROMPT_CATALOG[PROMPT_IDS.SD_QUALITY_REVIEW].variableKeys },
  { promptId: PROMPT_IDS.SD_COMPLIANCE_CHECK, group: 'shortDrama', labelZh: '合规审查', labelEn: 'Compliance Check', variableKeys: PROMPT_CATALOG[PROMPT_IDS.SD_COMPLIANCE_CHECK].variableKeys },
  { promptId: PROMPT_IDS.SD_OVERSEAS_ADAPT, group: 'shortDrama', labelZh: '出海适配', labelEn: 'Overseas Adapt', variableKeys: PROMPT_CATALOG[PROMPT_IDS.SD_OVERSEAS_ADAPT].variableKeys },
]

export { PROMPT_META, type PromptMeta, type PromptGroupId }

function validatePlaceholders(promptId: PromptId, content: string): string[] {
  const entry = PROMPT_CATALOG[promptId]
  if (!entry) return [`Unknown prompt ID: ${promptId}`]
  const singlePattern = /\{([A-Za-z0-9_]+)\}/g
  const doublePattern = /\{\{([A-Za-z0-9_]+)\}\}/g
  const found = new Set<string>()
  for (const m of content.matchAll(singlePattern)) { if (m[1]) found.add(m[1]) }
  for (const m of content.matchAll(doublePattern)) { if (m[1]) found.add(m[1]) }
  const missing = entry.variableKeys.filter((k) => !found.has(k))
  return missing.map((k) => `Missing required variable: {${k}}`)
}

export const GET = apiHandler(async () => {
  const authResult = await requireUserAuth()
  if (isErrorResponse(authResult)) return authResult
  const { session } = authResult
  const userId = session.user.id

  const pref = await prisma.userPreference.findUnique({
    where: { userId },
    select: { promptOverrides: true },
  })

  let overrides: Record<string, string> = {}
  if (pref?.promptOverrides) {
    try { overrides = JSON.parse(pref.promptOverrides) } catch { /* ignore */ }
  }

  const catalog = PROMPT_META.map((meta) => ({
    ...meta,
    variableKeys: [...meta.variableKeys],
  }))

  return NextResponse.json({ success: true, overrides, catalog })
})

export const PUT = apiHandler(async (request: NextRequest) => {
  const authResult = await requireUserAuth()
  if (isErrorResponse(authResult)) return authResult
  const { session } = authResult
  const userId = session.user.id

  const body = await request.json().catch(() => null)
  if (!body || typeof body.overrides !== 'object') {
    throw new ApiError('INVALID_PARAMS')
  }

  const incomingOverrides = body.overrides as Record<string, string>
  const errors: Array<{ key: string; errors: string[] }> = []
  const cleanedOverrides: Record<string, string> = {}

  for (const [key, value] of Object.entries(incomingOverrides)) {
    if (typeof value !== 'string') continue
    const trimmed = value.trim()
    if (!trimmed) continue

    const [promptId, locale] = key.split(':') as [string, string]
    if (!promptId || !locale) continue
    if (!PROMPT_CATALOG[promptId as PromptId]) continue

    const validationErrors = validatePlaceholders(promptId as PromptId, trimmed)
    if (validationErrors.length > 0) {
      errors.push({ key, errors: validationErrors })
      continue
    }

    cleanedOverrides[key] = trimmed
  }

  if (errors.length > 0) {
    return NextResponse.json(
      { success: false, error: 'Validation failed', validationErrors: errors },
      { status: 400 },
    )
  }

  await prisma.userPreference.upsert({
    where: { userId },
    update: { promptOverrides: JSON.stringify(cleanedOverrides) },
    create: { userId, promptOverrides: JSON.stringify(cleanedOverrides) },
  })

  invalidateUserPromptOverrides(userId)

  return NextResponse.json({ success: true })
})
