import { resolveTaskResponse } from '@/lib/task/client'

interface ApiFetchLike {
  (input: string, init?: RequestInit): Promise<Response>
}

interface ExpandHomeStoryPayload {
  expandedText?: string
}

export interface AiWriteTaskUpdate {
  status: string
  progress: number | null
}

export type AiWriteMode = 'outline' | 'expand'

export interface ExpandHomeStoryParams {
  apiFetch: ApiFetchLike
  prompt: string
  mode?: AiWriteMode
  onTaskUpdate?: (update: AiWriteTaskUpdate) => void
}

export interface ExpandHomeStoryResult {
  expandedText: string
}

export async function expandHomeStory({
  apiFetch,
  prompt,
  mode = 'outline',
  onTaskUpdate,
}: ExpandHomeStoryParams): Promise<ExpandHomeStoryResult> {
  const response = await apiFetch('/api/user/ai-story-expand', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      mode,
    }),
  })

  const result = await resolveTaskResponse<ExpandHomeStoryPayload>(response, {
    onTaskUpdate: onTaskUpdate
      ? (task) => onTaskUpdate({ status: task.status, progress: task.progress ?? null })
      : undefined,
  })
  const expandedText = typeof result.expandedText === 'string' ? result.expandedText.trim() : ''
  if (!expandedText) {
    throw new Error('AI story expand response missing expandedText')
  }

  return {
    expandedText,
  }
}
