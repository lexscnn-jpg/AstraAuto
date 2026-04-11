import { NextRequest, NextResponse } from 'next/server'
import { requireUserAuth, isErrorResponse } from '@/lib/api-auth'
import { apiHandler, ApiError } from '@/lib/api-errors'
import { PROMPT_CATALOG, getPromptTemplate, type PromptId, type PromptLocale } from '@/lib/prompt-i18n'

export const GET = apiHandler(async (
  _request: NextRequest,
  context: { params: Promise<{ promptId: string }> },
) => {
  const authResult = await requireUserAuth()
  if (isErrorResponse(authResult)) return authResult

  const { promptId: rawPromptId } = await context.params
  const promptId = rawPromptId as PromptId

  if (!PROMPT_CATALOG[promptId]) {
    throw new ApiError('INVALID_PARAMS')
  }

  const locales: PromptLocale[] = ['zh', 'en']
  const templates: Record<string, string> = {}
  for (const locale of locales) {
    try {
      templates[locale] = getPromptTemplate(promptId, locale)
    } catch {
      templates[locale] = ''
    }
  }

  return NextResponse.json({ success: true, promptId, templates })
})
