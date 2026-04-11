import type { Job } from 'bullmq'
import { executeAiTextStep } from '@/lib/ai-runtime'
import { withInternalLLMStreamCallbacks } from '@/lib/llm-observe/internal-stream-context'
import { buildPromptAsync, PROMPT_IDS } from '@/lib/prompt-i18n'
import type { TaskJobData } from '@/lib/task/types'
import { reportTaskProgress } from '@/lib/workers/shared'
import { assertTaskActive } from '@/lib/workers/utils'
import { createWorkerLLMStreamCallbacks, createWorkerLLMStreamContext } from './llm-stream'

function readText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

export async function handleSdOverseasAdaptTask(job: Job<TaskJobData>) {
  const payload = (job.data.payload || {}) as Record<string, unknown>
  const originalScript = readText(payload.original_script).trim()
  const targetPlatform = readText(payload.target_platform).trim()
  const targetLanguage = readText(payload.target_language).trim()
  const analysisModel = readText(payload.analysisModel).trim()

  if (!originalScript) throw new Error('original_script is required')
  if (!analysisModel) throw new Error('analysisModel is required')

  const prompt = await buildPromptAsync({
    promptId: PROMPT_IDS.SD_OVERSEAS_ADAPT,
    locale: job.data.locale,
    userId: job.data.userId,
    variables: {
      original_script: originalScript,
      target_platform: targetPlatform || 'ReelShort',
      target_language: targetLanguage || 'English',
    },
  })

  await reportTaskProgress(job, 25, {
    stage: 'sd_overseas_adapt_prepare',
    stageLabel: '准备出海适配',
    displayMode: 'loading',
  })
  await assertTaskActive(job, 'sd_overseas_adapt_prepare')

  const streamContext = createWorkerLLMStreamContext(job, 'sd_overseas_adapt')
  const streamCallbacks = createWorkerLLMStreamCallbacks(job, streamContext)

  const completion = await withInternalLLMStreamCallbacks(
    streamCallbacks,
    async () =>
      await executeAiTextStep({
        userId: job.data.userId,
        model: analysisModel,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.6,
        projectId: job.data.projectId,
        action: 'sd_overseas_adapt',
        meta: { stepId: 'sd_overseas_adapt', stepTitle: '出海适配', stepIndex: 1, stepTotal: 1 },
      }),
  )
  await streamCallbacks.flush()
  await assertTaskActive(job, 'sd_overseas_adapt_persist')

  const resultText = completion.text.trim()
  if (!resultText) throw new Error('SD overseas adaptation response is empty')

  await reportTaskProgress(job, 96, {
    stage: 'sd_overseas_adapt_done',
    stageLabel: '出海适配完成',
    displayMode: 'loading',
  })

  return { adaptedScript: resultText }
}
