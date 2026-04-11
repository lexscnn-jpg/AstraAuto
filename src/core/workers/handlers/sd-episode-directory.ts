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

export async function handleSdEpisodeDirectoryTask(job: Job<TaskJobData>) {
  const payload = (job.data.payload || {}) as Record<string, unknown>
  const storyOutline = readText(payload.story_outline).trim()
  const characters = readText(payload.characters).trim()
  const episodeCount = readText(payload.episode_count).trim()
  const analysisModel = readText(payload.analysisModel).trim()

  if (!storyOutline) throw new Error('story_outline is required')
  if (!analysisModel) throw new Error('analysisModel is required')

  const prompt = await buildPromptAsync({
    promptId: PROMPT_IDS.SD_EPISODE_DIRECTORY,
    locale: job.data.locale,
    userId: job.data.userId,
    variables: {
      story_outline: storyOutline,
      characters: characters || '待生成',
      episode_count: episodeCount || '80',
    },
  })

  await reportTaskProgress(job, 25, {
    stage: 'sd_episode_directory_prepare',
    stageLabel: '准备分集目录',
    displayMode: 'loading',
  })
  await assertTaskActive(job, 'sd_episode_directory_prepare')

  const streamContext = createWorkerLLMStreamContext(job, 'sd_episode_directory')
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
        action: 'sd_episode_directory',
        meta: { stepId: 'sd_episode_directory', stepTitle: '分集目录', stepIndex: 1, stepTotal: 1 },
      }),
  )
  await streamCallbacks.flush()
  await assertTaskActive(job, 'sd_episode_directory_persist')

  const resultText = completion.text.trim()
  if (!resultText) throw new Error('SD episode directory response is empty')

  await reportTaskProgress(job, 96, {
    stage: 'sd_episode_directory_done',
    stageLabel: '分集目录完成',
    displayMode: 'loading',
  })

  return { episodeDirectory: resultText }
}
