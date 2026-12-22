import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getLatestQARun } from './qa'

const fetchMock = vi.fn()

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response
}

const sampleRun = {
  id: 'qa-1',
  project_id: 'p1',
  generation_run_id: 'gen-1',
  status: 'completed',
  checks: [],
  passed_count: 13,
  failed_count: 0,
  skipped_count: 0,
  fix_attempts: 0,
  fixes_applied: [],
  error_code: null,
  error_message: null,
  created_at: '2026-12-22T10:00:00Z',
  started_at: '2026-12-22T10:00:01Z',
  finished_at: '2026-12-22T10:00:05Z',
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

describe('getLatestQARun', () => {
  it('returns the run when one exists', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, sampleRun))
    await expect(getLatestQARun('p1')).resolves.toEqual(sampleRun)
  })

  it('returns null when QA has never run (empty-state contract)', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, null))
    await expect(getLatestQARun('p1')).resolves.toBeNull()
  })

  it('still treats a legacy404 as "no run yet"', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(404, { detail: 'QA run not found.' }),
    )
    await expect(getLatestQARun('p1')).resolves.toBeNull()
  })

  it('rethrows unexpected server errors', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(500, { detail: 'Internal database or server error' }),
    )
    await expect(getLatestQARun('p1')).rejects.toMatchObject({ status: 500 })
  })
})
