export type QARunStatus = 'queued' | 'running' | 'completed' | 'failed'
export type QACheckStatus = 'passed' | 'failed' | 'skipped'

export interface ApiQACheck {
  id: string
  name: string
  status: QACheckStatus
  message: string
  details: string | null
  suggestion: string | null
  duration_ms: number
}

export interface ApiQAFix {
  check_id: string
  fix: string
  attempt: number
  result: 'applied' | 'failed'
  note: string | null
}

export interface ApiQARun {
  id: string
  project_id: string
  generation_run_id: string | null
  status: QARunStatus
  checks: ApiQACheck[]
  passed_count: number
  failed_count: number
  skipped_count: number
  fix_attempts: number
  fixes_applied: ApiQAFix[]
  error_code: string | null
  error_message: string | null
  created_at: string
  started_at: string | null
  finished_at: string | null
}
