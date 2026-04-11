import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildMockRequest } from '../helpers/request'

vi.mock('@/lib/api-auth', () => {
  const unauthorized = () =>
    new Response(
      JSON.stringify({ error: { code: 'UNAUTHORIZED' } }),
      { status: 401, headers: { 'content-type': 'application/json' } },
    )
  return {
    isErrorResponse: (value: unknown) => value instanceof Response,
    requireUserAuth: async () => unauthorized(),
  }
})

vi.mock('@/lib/prisma', () => ({
  prisma: {
    userPreference: { findUnique: vi.fn(async () => null), upsert: vi.fn() },
  },
}))

describe('regression - prompt-overrides API rejects unauthenticated requests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('GET /api/user/prompt-overrides returns 401 without session', async () => {
    const mod = await import('@/app/api/user/prompt-overrides/route')
    const req = buildMockRequest({ path: '/api/user/prompt-overrides', method: 'GET' })
    const res = await mod.GET(req, { params: Promise.resolve({}) })
    expect(res.status).toBe(401)
  })

  it('PUT /api/user/prompt-overrides returns 401 without session', async () => {
    const mod = await import('@/app/api/user/prompt-overrides/route')
    const req = buildMockRequest({
      path: '/api/user/prompt-overrides',
      method: 'PUT',
      body: { overrides: {} },
    })
    const res = await mod.PUT(req, { params: Promise.resolve({}) })
    expect(res.status).toBe(401)
  })
})
