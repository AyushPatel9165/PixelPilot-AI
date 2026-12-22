import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteProject, uploadScreenshot } from './projects'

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

describe('deleteProject', () => {
  it('issues DELETE against the encoded project id', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 204,
      json: async () => {
        throw new Error('no body')
      },
    } as unknown as Response)

    await expect(deleteProject('a b')).resolves.toBeUndefined()
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/v1/projects/a%20b')
    expect(init.method).toBe('DELETE')
  })

  it('propagates API failures so the UI can show them', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(404, { detail: 'Project not found.' }),
    )
    await expect(deleteProject('missing')).rejects.toMatchObject({
      status: 404,
    })
  })
})

describe('uploadScreenshot', () => {
  it('posts the file as multipart form data', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(201, {
        id: 'abc',
        name: 'shot.png',
        type: 'image/png',
        size: 3,
        file_url: '/api/v1/projects/p1/screenshots/abc/file',
      }),
    )
    const file = new File(['img'], 'shot.png', { type: 'image/png' })
    const entry = await uploadScreenshot('p1', file)

    expect(entry.id).toBe('abc')
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/v1/projects/p1/screenshots/upload')
    expect(init.method).toBe('POST')
    expect(init.body).toBeInstanceOf(FormData)
    expect((init.body as FormData).get('file')).toBe(file)
  })
})
