import { apiRequest } from './client'

/** One-input agent: website name or reference → Figma + code. */

export interface AgentRun {
  project_id: string
  name: string
  website_url: string
  mode: string
  pipeline_run_id: string
  source_type?: string | null
  canonical_url?: string | null
  source_identity?: string | null
  source_note?: string | null
}

export interface ValidationCheck {
  id: string
  label: string
  status: 'passed' | 'warning' | 'failed' | 'skipped' | 'unverified'
  detail: string
  required?: boolean
}

export interface SourceClassification {
  source_type?: string | null
  canonical_url?: string | null
  identity?: string | null
  suggested_name?: string | null
  note?: string | null
}

export interface QaScopeSummary {
  scope: string
  passed: number
  failed: number
  skipped: number
  total: number
  fix_attempts?: number
}

export interface DesignValidation {
  schema: string
  project_id: string
  project_name: string
  generated_at: string
  status: 'passed' | 'completed_with_warnings' | 'failed'
  scope?: string
  source_classification?: SourceClassification | null
  qa_summary?: QaScopeSummary | null
  summary: {
    passed: number
    warning: number
    failed: number
    skipped?: number
    unverified?: number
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
