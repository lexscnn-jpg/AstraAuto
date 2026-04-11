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

export async function handleSdStoryOutlineTask(job: Job<TaskJobData>) {
  const payload = (job.data.payload || {}) as Record<string, unknown>
  const topicReport = readText(payload.topic_report).trim()
  const episodeCount = readText(payload.episode_count).trim()
  const tone = readText(payload.tone).trim()
  const analysisModel = readText(payload.analysisModel).trim()

  if (!topicReport) throw new Error('topic_report is required')
  if (!analysisModel) throw new Error('analysisModel is required')

  const prompt = await buildPromptAsync({
    promptId: PROMPT_IDS.SD_STORY_OUTLINE,
    locale: job.data.locale,
    userId: job.data.userId,
    variables: {
      topic_report: topicReport,
      episode_count: episodeCount || '80',
      tone: tone || '爽燃',
    },
  })

  await reportTaskProgress(job, 25, {
    stage: 'sd_story_outline_prepare',
    stageLabel: '准备大纲生成',
    displayMode: 'loading',
  })
  await assertTaskActive(job, 'sd_story_outline_prepare')

  const streamContext = createWorkerLLMStreamContext(job, 'sd_story_outline')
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
        action: 'sd_story_outline',
        meta: { stepId: 'sd_story_outline', stepTitle: '故事大纲', stepIndex: 1, stepTotal: 1 },
      }),
  )
  await streamCallbacks.flush()
  await assertTaskActive(job, 'sd_story_outline_persist')

  const resultText = completion.text.trim()
  if (!resultText) throw new Error('SD story outline response is empty')

  await reportTaskProgress(job, 96, {
    stage: 'sd_story_outline_done',
    stageLabel: '大纲生成完成',
    displayMode: 'loading',
  })

  return { storyOutline: resultText }
}
