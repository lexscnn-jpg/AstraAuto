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

export async function handleSdCharacterDevTask(job: Job<TaskJobData>) {
  const payload = (job.data.payload || {}) as Record<string, unknown>
  const storyOutline = readText(payload.story_outline).trim()
  const genre = readText(payload.genre).trim()
  const analysisModel = readText(payload.analysisModel).trim()

  if (!storyOutline) throw new Error('story_outline is required')
  if (!analysisModel) throw new Error('analysisModel is required')

  const prompt = await buildPromptAsync({
    promptId: PROMPT_IDS.SD_CHARACTER_DEV,
    locale: job.data.locale,
    userId: job.data.userId,
    variables: {
      story_outline: storyOutline,
      genre: genre || '通用',
    },
  })

  await reportTaskProgress(job, 25, {
    stage: 'sd_character_dev_prepare',
    stageLabel: '准备角色开发',
    displayMode: 'loading',
  })
  await assertTaskActive(job, 'sd_character_dev_prepare')

  const streamContext = createWorkerLLMStreamContext(job, 'sd_character_dev')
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
        action: 'sd_character_dev',
        meta: { stepId: 'sd_character_dev', stepTitle: '角色开发', stepIndex: 1, stepTotal: 1 },
      }),
  )
  await streamCallbacks.flush()
  await assertTaskActive(job, 'sd_character_dev_persist')

  const resultText = completion.text.trim()
  if (!resultText) throw new Error('SD character dev response is empty')

  await reportTaskProgress(job, 96, {
    stage: 'sd_character_dev_done',
    stageLabel: '角色开发完成',
    displayMode: 'loading',
  })

  return { characters: resultText }
}
