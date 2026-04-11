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

export async function handleSdTopicSelectionTask(job: Job<TaskJobData>) {
  const payload = (job.data.payload || {}) as Record<string, unknown>
  const genrePreferences = readText(payload.genre_preferences).trim()
  const targetAudience = readText(payload.target_audience).trim()
  const platform = readText(payload.platform).trim()
  const analysisModel = readText(payload.analysisModel).trim()

  if (!genrePreferences) throw new Error('genre_preferences is required')
  if (!analysisModel) throw new Error('analysisModel is required')

  const prompt = await buildPromptAsync({
    promptId: PROMPT_IDS.SD_TOPIC_SELECTION,
    locale: job.data.locale,
    userId: job.data.userId,
    variables: {
      genre_preferences: genrePreferences,
      target_audience: targetAudience || '全年龄',
      platform: platform || '通用',
    },
  })

  await reportTaskProgress(job, 25, {
    stage: 'sd_topic_selection_prepare',
    stageLabel: '准备选题分析',
    displayMode: 'loading',
  })
  await assertTaskActive(job, 'sd_topic_selection_prepare')

  const streamContext = createWorkerLLMStreamContext(job, 'sd_topic_selection')
  const streamCallbacks = createWorkerLLMStreamCallbacks(job, streamContext)

  const completion = await withInternalLLMStreamCallbacks(
    streamCallbacks,
    async () =>
      await executeAiTextStep({
        userId: job.data.userId,
        model: analysisModel,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7,
        projectId: job.data.projectId,
        action: 'sd_topic_selection',
        meta: { stepId: 'sd_topic_selection', stepTitle: '选题立项', stepIndex: 1, stepTotal: 1 },
      }),
  )
  await streamCallbacks.flush()
  await assertTaskActive(job, 'sd_topic_selection_persist')

  const resultText = completion.text.trim()
  if (!resultText) throw new Error('SD topic selection response is empty')

  await reportTaskProgress(job, 96, {
    stage: 'sd_topic_selection_done',
    stageLabel: '选题分析完成',
    displayMode: 'loading',
  })

  return { topicReport: resultText }
}
