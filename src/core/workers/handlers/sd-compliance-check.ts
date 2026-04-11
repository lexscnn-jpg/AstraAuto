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

export async function handleSdComplianceCheckTask(job: Job<TaskJobData>) {
  const payload = (job.data.payload || {}) as Record<string, unknown>
  const scriptContent = readText(payload.script_content).trim()
  const targetMarket = readText(payload.target_market).trim()
  const analysisModel = readText(payload.analysisModel).trim()

  if (!scriptContent) throw new Error('script_content is required')
  if (!analysisModel) throw new Error('analysisModel is required')

  const prompt = await buildPromptAsync({
    promptId: PROMPT_IDS.SD_COMPLIANCE_CHECK,
    locale: job.data.locale,
    userId: job.data.userId,
    variables: {
      script_content: scriptContent,
      target_market: targetMarket || '中国大陆',
    },
  })

  await reportTaskProgress(job, 25, {
    stage: 'sd_compliance_check_prepare',
    stageLabel: '准备合规审核',
    displayMode: 'loading',
  })
  await assertTaskActive(job, 'sd_compliance_check_prepare')

  const streamContext = createWorkerLLMStreamContext(job, 'sd_compliance_check')
  const streamCallbacks = createWorkerLLMStreamCallbacks(job, streamContext)

  const completion = await withInternalLLMStreamCallbacks(
    streamCallbacks,
    async () =>
      await executeAiTextStep({
        userId: job.data.userId,
        model: analysisModel,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
        projectId: job.data.projectId,
        action: 'sd_compliance_check',
        meta: { stepId: 'sd_compliance_check', stepTitle: '合规审核', stepIndex: 1, stepTotal: 1 },
      }),
  )
  await streamCallbacks.flush()
  await assertTaskActive(job, 'sd_compliance_check_persist')

  const resultText = completion.text.trim()
  if (!resultText) throw new Error('SD compliance check response is empty')

  await reportTaskProgress(job, 96, {
    stage: 'sd_compliance_check_done',
    stageLabel: '合规审核完成',
    displayMode: 'loading',
  })

  return { complianceResult: resultText }
}
