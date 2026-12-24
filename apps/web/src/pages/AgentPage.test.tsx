import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AgentPage } from './AgentPage'
import * as agentsApi from '../api/agents'
import * as pipelineApi from '../api/pipeline'
import type { DesignValidation } from '../api/agents'
import type { ApiPipelineRun } from '../types/pipeline'

vi.mock('../api/agents', async () => {
  const actual = await vi.importActual<typeof import('../api/agents')>('../api/agents')
  return {
    ...actual,
    runAgent: vi.fn(),
    getDesignValidation: vi.fn(),
  }
})

vi.mock('../api/pipeline', async () => {
  const actual = await vi.importActual<typeof import('../api/pipeline')>('../api/pipeline')
  return {
    ...actual,
    getLatestPipeline: vi.fn(),
  }
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

function makePipeline(overrides: Partial<ApiPipelineRun> = {}): ApiPipelineRun {
  return {
    id: 'run-1',
    project_id: 'proj-1',
    mode: 'restricted_live',
    fixture_id: null,
    status: 'completed',
    stage: 'qa',
    stages: [
      { stage: 'analysis', status: 'completed', detail: 'ok', at: '2026-12-24T00:00:01Z' },
      { stage: 'design-system', status: 'completed', detail: 'ok', at: '2026-12-24T00:00:03Z' },
      { stage: 'code', status: 'completed', detail: 'ok', at: '2026-12-24T00:00:06Z' },
      { stage: 'qa', status: 'completed', detail: 'ok', at: '2026-12-24T00:00:10Z' },
    ],
    error_code: null,
    error_message: null,
    created_at: '2026-12-24T00:00:00Z',
    started_at: '2026-12-24T00:00:00Z',
    finished_at: '2026-12-24T00:00:10Z',
    ...overrides,
  }
}

function makeValidation(overrides: Partial<DesignValidation> = {}): DesignValidation {
  return {
    schema: 'pixelpilot.design-validation/1',
    project_id: 'proj-1',
    project_name: 'GitHub — AyushPatel9165',
    generated_at: '2026-12-24T00:00:10Z',
    status: 'passed',
    scope: 'delivery',
    source_classification: {
      source_type: 'github_profile',
      canonical_url: 'https://github.com/AyushPatel9165',
      identity: 'AyushPatel9165',
      note: 'Public GitHub profile page only — no repository source code or authenticated API data was inspected.',
    },
    qa_summary: {
      scope: 'qa',
      passed: 10,
      failed: 0,
      skipped: 3,
      total: 13,
      fix_attempts: 0,
    },
    summary: {
      passed: 10,
      warning: 0,
      failed: 0,
      skipped: 0,
      unverified: 0,
      total: 10,
    },
    checks: [
      { id: 'code_generated', label: 'Code generated', status: 'passed', detail: '16 files' },
      { id: 'qa_validation', label: 'QA validation passed', status: 'passed', detail: '10/13 QA checks passed (3 skipped — not counted as passed).' },
    ],
    ...overrides,
  }
}

function renderPage() {
  return render(
    <MemoryRouter>
      <AgentPage />
    </MemoryRouter>,
  )
}

describe('AgentPage', () => {
  it('shows FAILED delivery, source classification, QA vs delivery scopes, and disables bundle download on DeliveryValidationFailed', async () => {
    vi.mocked(agentsApi.runAgent).mockResolvedValue({
      project_id: 'proj-1',
      name: 'GitHub — AyushPatel9165',
      website_url: 'https://github.com/AyushPatel9165',
      mode: 'restricted_live',
      pipeline_run_id: 'run-1',
      source_type: 'github_profile',
      canonical_url: 'https://github.com/AyushPatel9165',
      source_identity: 'AyushPatel9165',
      source_note: 'Public GitHub profile page only — no repository source code or authenticated API data was inspected.',
    })
    vi.mocked(pipelineApi.getLatestPipeline).mockResolvedValue(
      makePipeline({
        status: 'failed',
        error_code: 'DeliveryValidationFailed',
        error_message: 'Delivery validation failed: Typography extracted, Payload tokens complete',
      }),
    )
    vi.mocked(agentsApi.getDesignValidation).mockResolvedValue(
      makeValidation({
        status: 'failed',
        summary: { passed: 10, warning: 1, failed: 2, skipped: 1, unverified: 1, total: 15 },
        checks: [
          { id: 'typography', label: 'Typography extracted', status: 'failed', detail: 'No typography entries in the manifest.' },
          { id: 'spacing_disclosure', label: 'Spacing & radius disclosed', status: 'warning', detail: 'Inferred defaults disclosed.' },
          { id: 'code_generated', label: 'Code generated', status: 'passed', detail: '16 files' },
          { id: 'opt_skip', label: 'Optional check', status: 'skipped', detail: 'Skipped in offline mode.' },
          { id: 'opt_unv', label: 'External check', status: 'unverified', detail: 'Not verified.' },
        ],
      }),
    )

    renderPage()
    fireEvent.change(screen.getByLabelText(/website name or reference url/i), {
      target: { value: 'https://github.com/AyushPatel9165' },
    })
    fireEvent.click(screen.getByRole('button', { name: /run agent/i }))

    await waitFor(() => {
      expect(screen.getByText(/Delivery FAILED for “GitHub — AyushPatel9165”/)).toBeTruthy()
    })
    expect(screen.queryByText(/Pipeline completed/)).toBeNull()
    expect(screen.getByText(/GitHub profile \(AyushPatel9165\)/)).toBeTruthy()
    expect(screen.getByText(/Public GitHub profile page only/)).toBeTruthy()
    expect(screen.getByText(/Delivery scope: 10 passed · 1 warning\(s\) · 2 failed · 1 skipped · 1 unverified of 15 checks/)).toBeTruthy()
    expect(screen.getByText(/QA scope \(generated app\): 10\/13 passed · 0 failed · 3 skipped/)).toBeTruthy()
    expect(screen.getByText('Skipped')).toBeTruthy()
    expect(screen.getByText('Unverified')).toBeTruthy()
    expect(screen.getByRole('button', { name: /bundle unavailable/i }).hasAttribute('disabled')).toBe(true)
    expect(screen.queryByRole('link', { name: /download bundle/i })).toBeNull()
  })

  it('shows Completed with warnings and enables bundle download when no required checks fail', async () => {
    vi.mocked(agentsApi.runAgent).mockResolvedValue({
      project_id: 'proj-1',
      name: 'Stripe',
      website_url: 'https://stripe.com',
      mode: 'restricted_live',
      pipeline_run_id: 'run-1',
      source_type: 'website',
    })
    vi.mocked(pipelineApi.getLatestPipeline).mockResolvedValue(makePipeline({ status: 'completed' }))
    vi.mocked(agentsApi.getDesignValidation).mockResolvedValue(
      makeValidation({
        project_name: 'Stripe',
        status: 'completed_with_warnings',
        source_classification: { source_type: 'website', canonical_url: 'https://stripe.com', identity: 'stripe.com', note: null },
        summary: { passed: 10, warning: 1, failed: 0, skipped: 0, unverified: 0, total: 11 },
      }),
    )

    renderPage()
    fireEvent.change(screen.getByLabelText(/website name or reference url/i), {
      target: { value: 'https://stripe.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: /run agent/i }))

    await waitFor(() => {
      expect(screen.getByText(/Completed with warnings for “Stripe”/)).toBeTruthy()
    })
    expect(screen.getByText(/Delivery completed with warnings/)).toBeTruthy()
    expect(screen.getByRole('link', { name: /download bundle/i })).toBeTruthy()
  })

  it('shows Delivery passed when every check passes', async () => {
    vi.mocked(agentsApi.runAgent).mockResolvedValue({
      project_id: 'proj-1',
      name: 'Example',
      website_url: 'https://example.com',
      mode: 'restricted_live',
      pipeline_run_id: 'run-1',
      source_type: 'website',
    })
    vi.mocked(pipelineApi.getLatestPipeline).mockResolvedValue(makePipeline({ status: 'completed' }))
    vi.mocked(agentsApi.getDesignValidation).mockResolvedValue(
      makeValidation({
        project_name: 'Example',
        status: 'passed',
        source_classification: { source_type: 'website', canonical_url: 'https://example.com', identity: 'example.com', note: null },
      }),
    )

    renderPage()
    fireEvent.change(screen.getByLabelText(/website name or reference url/i), {
      target: { value: 'https://example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: /run agent/i }))

    await waitFor(() => {
      expect(screen.getByText(/Delivery passed for “Example”/)).toBeTruthy()
    })
    expect(screen.getByRole('link', { name: /download bundle/i })).toBeTruthy()
  })
})
