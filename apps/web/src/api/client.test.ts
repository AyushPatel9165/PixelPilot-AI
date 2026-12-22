import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiRequest } from './client'

const fetchMock = vi.fn()

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('VITE_API_BASE_URL', '')
  fetchMock.mockReset()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('apiRequest', () => {
  it('parses JSON response bodies', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { id: 'p1' }))
    await expect(apiRequest('/api/v1/projects')).resolves.toEqual({ id: 'p1' })
  })

  it('returns null for200-with-null latest reads', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, null))
    await expect(apiRequest('/api/v1/projects/x/pipeline')).resolves.toBeNull()
  })

  it('resolves undefined on204 no-content (DELETE)', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 204,
      json: async () => {
        throw new Error('no body')
      },
    } as unknown as Response)
    await expect(
      apiRequest('/api/v1/projects/x', { method: 'DELETE' }),
    ).resolves.toBeUndefined()
  })

  it('throws ApiError carrying the HTTP status and detail message', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(404, { detail: 'Project not found.' }),
    )
    const error = await apiRequest('/api/v1/projects/nope').catch(
      (caught: unknown) => caught,
    )
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(404)
    expect((error as ApiError).message).toBe('Project not found.')
  })

  it('maps network failures to a friendly ApiError', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    const error = await apiRequest('/api/v1/health').catch(
      (caught: unknown) => caught,
    )
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).kind).toBe('network')
  })

  it('does not force a JSON content type onto FormData uploads', async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, { ok: true }))
    const form = new FormData()
    form.append('file', new File(['x'], 'shot.png', { type: 'image/png' }))
    await apiRequest('/api/v1/projects/x/screenshots/upload', {
      method: 'POST',
      body: form,
    })
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(init.body).toBeInstanceOf(FormData)
    expect((init.headers as Headers).get('Content-Type')).toBeNull()
  })
})
