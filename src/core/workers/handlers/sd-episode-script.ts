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

export async function handleSdEpisodeScriptTask(job: Job<TaskJobData>) {
  const payload = (job.data.payload || {}) as Record<string, unknown>
  const episodeNumber = readText(payload.episode_number).trim()
  const episodeTitle = readText(payload.episode_title).trim()
  const episodeConflict = readText(payload.episode_conflict).trim()
  const storyOutline = readText(payload.story_outline).trim()
  const characters = readText(payload.characters).trim()
  const previousEpisodeSummary = readText(payload.previous_episode_summary).trim()
  const analysisModel = readText(payload.analysisModel).trim()

  if (!episodeNumber) throw new Error('episode_number is required')
  if (!analysisModel) throw new Error('analysisModel is required')

  const prompt = await buildPromptAsync({
    promptId: PROMPT_IDS.SD_EPISODE_SCRIPT,
    locale: job.data.locale,
    userId: job.data.userId,
    variables: {
      episode_number: episodeNumber,
      episode_title: episodeTitle || `第${episodeNumber}集`,
      episode_conflict: episodeConflict || '待定',
      story_outline: storyOutline || '待提供',
      characters: characters || '待提供',
      previous_episode_summary: previousEpisodeSummary || '无（第一集）',
    },
  })

  await reportTaskProgress(job, 25, {
    stage: 'sd_episode_script_prepare',
    stageLabel: `准备第${episodeNumber}集剧本`,
    displayMode: 'loading',
  })
  await assertTaskActive(job, 'sd_episode_script_prepare')

  const streamContext = createWorkerLLMStreamContext(job, 'sd_episode_script')
  const streamCallbacks = createWorkerLLMStreamCallbacks(job, streamContext)

  const completion = await withInternalLLMStreamCallbacks(
    streamCallbacks,
    async () =>
      await executeAiTextStep({
        userId: job.data.userId,
        model: analysisModel,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.8,
        projectId: job.data.projectId,
        action: 'sd_episode_script',
        meta: { stepId: 'sd_episode_script', stepTitle: `分集剧本 #${episodeNumber}`, stepIndex: 1, stepTotal: 1 },
      }),
  )
  await streamCallbacks.flush()
  await assertTaskActive(job, 'sd_episode_script_persist')

  const resultText = completion.text.trim()
  if (!resultText) throw new Error('SD episode script response is empty')

  await reportTaskProgress(job, 96, {
    stage: 'sd_episode_script_done',
    stageLabel: `第${episodeNumber}集剧本完成`,
    displayMode: 'loading',
  })

  return { episodeScript: resultText, episodeNumber }
}
