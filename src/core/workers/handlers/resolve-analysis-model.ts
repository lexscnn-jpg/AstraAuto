import { prisma } from '@/lib/prisma'
import { composeModelKey, parseModelKeyStrict } from '@/lib/model-config-contract'

type ResolveAnalysisModelInput = {
  userId: string
  inputModel?: unknown
  projectAnalysisModel?: unknown
}

type ResolveStoryboardLlmModelInput = {
  userId: string
  inputModel?: unknown
  projectStoryboardLlmModel?: unknown
  projectAnalysisModel?: unknown
}

function normalizeModelKey(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  const parsed = parseModelKeyStrict(trimmed)
  if (!parsed) return null
  return composeModelKey(parsed.provider, parsed.modelId)
}

export async function resolveAnalysisModel(input: ResolveAnalysisModelInput): Promise<string> {
  const modelFromInput = normalizeModelKey(input.inputModel)
  if (modelFromInput) return modelFromInput

  const modelFromProject = normalizeModelKey(input.projectAnalysisModel)
  if (modelFromProject) return modelFromProject

  const userPreference = await prisma.userPreference.findUnique({
    where: { userId: input.userId },
    select: { analysisModel: true },
  })
  const modelFromUserPreference = normalizeModelKey(userPreference?.analysisModel)
  if (modelFromUserPreference) return modelFromUserPreference

  throw new Error('ANALYSIS_MODEL_NOT_CONFIGURED: 请先在设置页面配置分析模型')
}

/**
 * Resolve the LLM model for storyboard generation.
 * Fallback chain: task override → project storyboardLlmModel → user storyboardLlmModel
 *   → project analysisModel → user analysisModel.
 */
export async function resolveStoryboardLlmModel(input: ResolveStoryboardLlmModelInput): Promise<string> {
  const fromInput = normalizeModelKey(input.inputModel)
  if (fromInput) return fromInput

  const fromProjectStoryboard = normalizeModelKey(input.projectStoryboardLlmModel)
  if (fromProjectStoryboard) return fromProjectStoryboard

  const userPref = await prisma.userPreference.findUnique({
    where: { userId: input.userId },
    select: { storyboardLlmModel: true, analysisModel: true },
  })

  const fromUserStoryboard = normalizeModelKey(userPref?.storyboardLlmModel)
  if (fromUserStoryboard) return fromUserStoryboard

  const fromProjectAnalysis = normalizeModelKey(input.projectAnalysisModel)
  if (fromProjectAnalysis) return fromProjectAnalysis

  const fromUserAnalysis = normalizeModelKey(userPref?.analysisModel)
  if (fromUserAnalysis) return fromUserAnalysis

  throw new Error('STORYBOARD_LLM_NOT_CONFIGURED: 请先在设置页面配置分镜LLM或分析模型')
}
