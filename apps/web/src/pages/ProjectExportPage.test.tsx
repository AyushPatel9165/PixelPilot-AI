import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProjectExportPage } from './ProjectExportPage'
import type { ProjectWorkspace } from '../types/project'

const PROJECT_ID = '11111111-2222-4333-8444-555555555555'

function makeProject(): ProjectWorkspace {
  return {
    id: PROJECT_ID,
    name: 'Northstar Studio',
    description: 'Export test',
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
  }
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={[`/projects/${PROJECT_ID}/export`]}>
      <Routes>
        <Route element={<Outlet context={makeProject()} />}>
          <Route path="/projects/:projectId/export" element={<ProjectExportPage />} />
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

const VALIDATION_REPORT = {
  schema: 'pixelpilot.design-validation/1',
  project_id: PROJECT_ID,
  project_name: 'Northstar Studio',
  generated_at: '2026-12-25T06:52:07.000Z',
  status: 'completed_with_warnings',
  scope: 'delivery',
  summary: { passed: 1, warning: 1, failed: 0, skipped: 0, unverified: 0, total: 2 },
  checks: [
    { id: 'analysis_complete', label: 'Analysis complete', status: 'passed', detail: '29 sections extracted.', required: true },
    { id: 'spacing_disclosure', label: 'Spacing disclosed', status: 'warning', detail: 'Built-in scale applied and disclosed.', required: true },
  ],
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('ProjectExportPage', () => {
  it('renders the full design-validation checklist with statuses and reasons', async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/design-validation')) return jsonResponse(VALIDATION_REPORT)
      if (url.includes('/generation')) return jsonResponse({ id: 'gen-1', status: 'completed' })
      return jsonResponse({}, 404)
    })

    renderPage()

    await waitFor(() => {
      expect(screen.getByText(/Design validation — every check, with its reason/)).toBeTruthy()
      expect(screen.getByText('Analysis complete')).toBeTruthy()
      expect(screen.getByText('29 sections extracted.')).toBeTruthy()
      expect(screen.getByText('Passed')).toBeTruthy()
      expect(screen.getByText('Warning')).toBeTruthy()
    })

    const archiveLink = screen.getByText('Download archive.json').closest('a')
    expect(archiveLink?.getAttribute('href')).toContain(`/projects/${PROJECT_ID}/export/archive.json`)
  })

  it('shows an honest unavailable notice when the validation report cannot load', async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/design-validation')) {
        return jsonResponse({ detail: 'The requested project was not found.' }, 404)
      }
      if (url.includes('/generation')) return jsonResponse({ id: 'gen-1', status: 'completed' })
      return jsonResponse({}, 404)
    })

    renderPage()

    await waitFor(() => {
      expect(screen.getByText(/Design-validation report unavailable/)).toBeTruthy()
    })
  })
})
