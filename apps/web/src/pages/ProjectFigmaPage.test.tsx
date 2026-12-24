import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProjectFigmaPage } from './ProjectFigmaPage'
import type { ProjectWorkspace } from '../types/project'

const PROJECT_ID = '11111111-2222-4333-8444-555555555555'

function makeProject(overrides: Partial<ProjectWorkspace> = {}): ProjectWorkspace {
  return {
    id: PROJECT_ID,
    name: 'Northstar Studio',
    description: 'Design system test',
    websiteUrl: 'https://example.test',
    figmaUrl: '',
    figmaFileUrl: null,
    figmaFileKey: null,
    figmaNodeId: null,
    figmaPageName: null,
    figmaVersion: null,
    figmaConnectionStatus: 'not_requested',
    screenshots: [],
    targetDevices: ['desktop', 'tablet', 'mobile'],
    themePreference: 'both',
    designFidelity: 'inspired-reference',
    sourceType: 'website_url',
    status: 'draft',
    createdAt: '2026-12-24T00:00:00Z',
    updatedAt: '2026-12-24T00:00:00Z',
    ...overrides,
  }
}

function renderPage(project: ProjectWorkspace = makeProject()) {
  return render(
    <MemoryRouter initialEntries={[`/projects/${project.id}/figma`]}>
      <Routes>
        <Route element={<Outlet context={project} />}>
          <Route path="/projects/:projectId/figma" element={<ProjectFigmaPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('ProjectFigmaPage', () => {
  it('excludes legacy ayush URL, fixes payload URL port, and removes fake demo controls', async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/figma/connection')) {
        return jsonResponse({ configured: false, handle: null, email: null, status: 'not_configured' })
      }
      if (url.includes('/analyses')) {
        return jsonResponse({ items: [], page: 1, page_size: 20, total: 0, pages: 1 })
      }
      if (url.includes('/figma/payload')) {
        return jsonResponse(null)
      }
      if (url.includes('/figma/report')) {
        return jsonResponse(null)
      }
      return jsonResponse({}, 404)
    })

    const { container } = renderPage()

    await waitFor(() => {
      expect(screen.getByText('NOT CONFIGURED')).toBeTruthy()
      expect(screen.getByText('No design manifest payload yet')).toBeTruthy()
      expect(screen.getAllByText(/NOT VERIFIED/).length).toBeGreaterThanOrEqual(1)
    })

    expect(container.innerHTML).not.toContain('QpXJ0IZmRcMeEEwMex0crd')
    expect(container.innerHTML).not.toContain('ayush')
    expect(screen.queryByText(/DEMO · NOT STARTED/i)).toBeNull()
    expect(screen.queryByText(/Reset Demo Workflow/i)).toBeNull()
    expect(screen.queryByRole('button', { name: /Start Generation/i })).toBeNull()

    const payloadInput = screen.getByLabelText(/Backend payload endpoint/i) as HTMLInputElement
    expect(payloadInput.value).toBe(`http://localhost:8000/api/v1/projects/${PROJECT_ID}/figma/payload`)
  })

  it('shows INVALID TOKEN when connection check fails with 401/403', async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/figma/connection')) {
        return jsonResponse({ detail: 'Figma rejected the token (403).' }, 502)
      }
      if (url.includes('/analyses')) {
        return jsonResponse({ items: [], page: 1, page_size: 20, total: 0, pages: 1 })
      }
      return jsonResponse(null)
    })

    renderPage()
    await waitFor(() => {
      expect(screen.getByText('INVALID TOKEN')).toBeTruthy()
    })
  })

  it('validates invalid destination Figma URLs inline before saving', async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/figma/connection')) return jsonResponse({ configured: false, handle: null, email: null })
      if (url.includes('/analyses')) return jsonResponse({ items: [], page: 1, page_size: 20, total: 0, pages: 1 })
      return jsonResponse(null)
    })

    renderPage()
    const input = await screen.findByLabelText(/Figma file URL/i)
    fireEvent.change(input, { target: { value: 'https://example.com/not-figma' } })
    fireEvent.click(screen.getByRole('button', { name: /Save source/i }))

    await waitFor(() => {
      expect(screen.getByText(/Enter a valid Figma file URL/i)).toBeTruthy()
    })
  })

  it('displays actual plugin generation report when recorded', async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/figma/connection')) {
        return jsonResponse({ configured: true, handle: 'tester', email: null, status: 'connected' })
      }
      if (url.includes('/analyses')) {
        return jsonResponse({ items: [{ status: 'completed' }], page: 1, page_size: 20, total: 1, pages: 1 })
      }
      if (url.includes('/figma/payload')) {
        return jsonResponse({
          schema: 'pixelpilot.figma-payload/1',
          generated_at: '2026-12-24T00:00:00Z',
          project: { id: PROJECT_ID, name: 'Northstar Studio' },
          tokens: { colors: [{ name: 'color/brand', value: '#2563eb' }], font: 'Inter' },
          buttons: ['Start'],
          frames: [{ name: 'Home', width: 1440, background: '#ffffff', sections: [{ name: 'Hero', body: 'Hi' }] }],
          manifest_version: 2,
        })
      }
      if (url.includes('/figma/report')) {
        return jsonResponse({
          project_id: PROJECT_ID,
          recorded_at: '2026-12-24T00:05:00Z',
          source: 'figma_desktop_plugin',
          status: 'completed',
          manifest_version: 2,
          file_name: 'My Real Destination File',
          page_name: 'PixelPilot — Northstar Studio (v2)',
          page_id: '10:1',
          frames_created: [
            { name: 'Home', width: 1440, height: 900, node_id: '10:2', sections_created: 1, auto_layout_applied: true },
          ],
          sections_created: 1,
          components_created: 1,
          instances_created: 1,
          nodes_created: 12,
          auto_layout_status: 'applied',
          duration_ms: 280,
          failed_operations: [],
          skipped_operations: [],
          warnings: [],
          error_message: null,
        })
      }
      return jsonResponse(null)
    })

    renderPage()
    await waitFor(() => {
      expect(screen.getByText(/CONNECTED · @tester/)).toBeTruthy()
      expect(screen.getByText(/My Real Destination File/)).toBeTruthy()
      expect(screen.getByText(/PixelPilot — Northstar Studio \(v2\)/)).toBeTruthy()
      expect(screen.getByText('280 ms')).toBeTruthy()
    })
  })
})
