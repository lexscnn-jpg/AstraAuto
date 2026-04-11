import type { Job } from 'bullmq'
import { generateMiniMaxMusic } from '@/lib/providers/minimax/music'
import { getProviderConfig } from '@/lib/api-config'
import { reportTaskProgress } from '@/lib/workers/shared'
import { assertTaskActive } from '@/lib/workers/utils'
import { uploadObject } from '@/lib/storage'
import type { TaskJobData } from '@/lib/task/types'

export async function handleMusicGenerateTask(job: Job<TaskJobData>) {
  const payload = (job.data.payload || {}) as Record<string, unknown>
  const prompt = typeof payload.prompt === 'string' ? payload.prompt.trim() : ''
  const lyrics = typeof payload.lyrics === 'string' ? payload.lyrics.trim() : ''
  const isInstrumental = payload.isInstrumental === true
  const model = typeof payload.model === 'string' ? payload.model.trim() : 'music-2.5'

  if (!prompt && !lyrics) {
    throw new Error('音乐描述或歌词至少需要填写一项')
  }

  await reportTaskProgress(job, 10, {
    stage: 'music_generate_submit',
    stageLabel: '提交音乐生成任务',
    displayMode: 'detail',
  })
  await assertTaskActive(job, 'music_generate_submit')

  const { apiKey } = await getProviderConfig(job.data.userId, 'minimax')

  const result = await generateMiniMaxMusic({
    model,
    prompt,
    lyrics: lyrics || undefined,
    isInstrumental,
    outputFormat: 'url',
  }, apiKey)

  if (!result.success) {
    throw new Error(result.error || '音乐生成失败')
  }

  await reportTaskProgress(job, 80, {
    stage: 'music_generate_upload',
    stageLabel: '上传音乐文件',
    displayMode: 'detail',
  })

  let cosKey: string | undefined
  if (result.audioUrl) {
    const audioResponse = await fetch(result.audioUrl, { signal: AbortSignal.timeout(60_000) })
    if (!audioResponse.ok) {
      throw new Error(`音乐文件下载失败: ${audioResponse.status}`)
    }
    const audioBuffer = Buffer.from(await audioResponse.arrayBuffer())
    const storageKey = `projects/${job.data.projectId}/music/${job.data.taskId}.mp3`
    cosKey = await uploadObject(audioBuffer, storageKey)
  } else if (result.audioData) {
    const storageKey = `projects/${job.data.projectId}/music/${job.data.taskId}.mp3`
    cosKey = await uploadObject(result.audioData, storageKey)
  }

  await reportTaskProgress(job, 96, {
    stage: 'music_generate_done',
    stageLabel: '音乐生成完成',
    displayMode: 'detail',
  })

  return {
    success: true,
    musicUrl: cosKey,
    durationMs: result.durationMs,
    sampleRate: result.sampleRate,
    prompt,
    isInstrumental,
  }
}
