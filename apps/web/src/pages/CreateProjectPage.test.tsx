import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CreateProjectPage } from './CreateProjectPage'

const PROJECT_ID = '11111111-2222-4333-8444-555555555555'

interface FetchCall {
  url: string
  method: string
  body: string | null
}

let calls: FetchCall[] = []

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/projects/new']}>
      <Routes>
        <Route path="/projects/new" element={<CreateProjectPage />} />
        <Route path="/projects/:projectId" element={<div>Project overview</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

function installFetchMock() {
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    const url = String(input)
    const method = String(init?.method ?? 'GET').toUpperCase()
    calls.push({ url, method, body: typeof init?.body === 'string' ? init.body : null })
    if (url.includes('/pipeline')) return jsonResponse({}, 202)
    if (url.includes('/screenshots')) return jsonResponse({}, 201)
    if (method === 'POST' && url.endsWith('/api/v1/projects')) {
      return jsonResponse({ id: PROJECT_ID, name: 'Shot Only' }, 201)
    }
    return jsonResponse({}, 404)
  })
}

beforeEach(() => {
  calls = []
  vi.stubGlobal('fetch', vi.fn())
  installFetchMock()
  // jsdom has no object-URL implementation; the upload preview uses it.
  URL.createObjectURL = vi.fn(() => 'blob:mock-preview')
  URL.revokeObjectURL = vi.fn()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('CreateProjectPage screenshot reference', () => {
  it('shows "not supported yet" and does not auto-start a pipeline for screenshot-only projects', async () => {
    renderPage()

    fireEvent.change(screen.getByPlaceholderText('e.g. Northstar Finance'), {
      target: { value: 'Shot Only' },
    })
    const fileInput = document.getElementById('reference-screenshots') as HTMLInputElement
    expect(fileInput).toBeTruthy()
    const file = new File(['fake-png'], 'shot.png', { type: 'image/png' })
    fireEvent.change(fileInput, { target: { files: [file] } })

    // Honest notice replaces any implication that screenshots get analysed.
    await waitFor(() => {
      const note = screen.getByRole('note')
      expect(note.textContent).toContain('Screenshot-reference analysis is not supported yet')
      expect(note.textContent).toContain('no vision model is configured')
    })

    fireEvent.click(screen.getByRole('button', { name: /Start generation/ }))

    await waitFor(() => {
      expect(screen.getByText('Project overview')).toBeTruthy()
    })
    // Project + screenshot upload happened...
    expect(calls.some((c) => c.method === 'POST' && c.url.endsWith('/api/v1/projects'))).toBe(true)
    expect(calls.some((c) => c.url.includes('/screenshots'))).toBe(true)
    // ...but no pipeline was auto-started (no silent demo-fixture run).
    expect(calls.some((c) => c.url.includes('/pipeline'))).toBe(false)
  })

  it('auto-starts the live pipeline when a website URL is provided', async () => {
    renderPage()

    fireEvent.change(screen.getByPlaceholderText('e.g. Northstar Finance'), {
      target: { value: 'Url Project' },
    })
    fireEvent.change(screen.getByPlaceholderText('https://example.com'), {
      target: { value: 'https://example.com' },
    })

    fireEvent.click(screen.getByRole('button', { name: /Start generation/ }))

    await waitFor(() => {
      expect(screen.getByText('Project overview')).toBeTruthy()
    })
    const pipelineCalls = calls.filter((c) => c.url.includes('/pipeline'))
    expect(pipelineCalls.length).toBe(1)
    expect(pipelineCalls[0].body).toContain('restricted_live')
  })
})
