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

export async function handleSdQualityReviewTask(job: Job<TaskJobData>) {
  const payload = (job.data.payload || {}) as Record<string, unknown>
  const episodeScript = readText(payload.episode_script).trim()
  const episodeNumber = readText(payload.episode_number).trim()
  const analysisModel = readText(payload.analysisModel).trim()

  if (!episodeScript) throw new Error('episode_script is required')
  if (!analysisModel) throw new Error('analysisModel is required')

  const prompt = await buildPromptAsync({
    promptId: PROMPT_IDS.SD_QUALITY_REVIEW,
    locale: job.data.locale,
    userId: job.data.userId,
    variables: {
      episode_script: episodeScript,
      episode_number: episodeNumber || '1',
    },
  })

  await reportTaskProgress(job, 25, {
    stage: 'sd_quality_review_prepare',
    stageLabel: '准备质量自检',
    displayMode: 'loading',
  })
  await assertTaskActive(job, 'sd_quality_review_prepare')

  const streamContext = createWorkerLLMStreamContext(job, 'sd_quality_review')
  const streamCallbacks = createWorkerLLMStreamCallbacks(job, streamContext)

  const completion = await withInternalLLMStreamCallbacks(
    streamCallbacks,
    async () =>
      await executeAiTextStep({
        userId: job.data.userId,
        model: analysisModel,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        projectId: job.data.projectId,
        action: 'sd_quality_review',
        meta: { stepId: 'sd_quality_review', stepTitle: '质量自检', stepIndex: 1, stepTotal: 1 },
      }),
  )
  await streamCallbacks.flush()
  await assertTaskActive(job, 'sd_quality_review_persist')

  const resultText = completion.text.trim()
  if (!resultText) throw new Error('SD quality review response is empty')

  await reportTaskProgress(job, 96, {
    stage: 'sd_quality_review_done',
    stageLabel: '质量自检完成',
    displayMode: 'loading',
  })

  return { qualityReport: resultText }
}
