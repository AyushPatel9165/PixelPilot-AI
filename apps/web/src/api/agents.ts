import { apiRequest } from './client'

/** One-input agent: website name or reference → Figma + code. */

export interface AgentRun {
  project_id: string
  name: string
  website_url: string
  mode: string
  pipeline_run_id: string
}

export interface ValidationCheck {
  id: string
  label: string
  status: 'passed' | 'warning' | 'failed'
  detail: string
}

export interface DesignValidation {
  schema: string
  project_id: string
  project_name: string
  generated_at: string
  status: 'passed' | 'failed'
  summary: {
    passed: number
    warning: number
    failed: number
    total: number
  }
  checks: ValidationCheck[]
}

export function runAgent(reference: string, signal?: AbortSignal) {
  return apiRequest<AgentRun>('/api/v1/agents/run', {
    method: 'POST',
    body: JSON.stringify({ reference }),
    signal,
  })
}

export function getDesignValidation(projectId: string, signal?: AbortSignal) {
  return apiRequest<DesignValidation>(
    `/api/v1/projects/${encodeURIComponent(projectId)}/design-validation`,
    { signal },
  )
}
