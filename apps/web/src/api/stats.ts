import { apiRequest } from './client'

export interface ApiDashboardStats {
  projects_total: number
  analyses_completed: number
  analyses_active: number
  manifests_total: number
  generation_runs_completed: number
  files_generated: number
  qa_runs_completed: number
  qa_checks_passed: number
  qa_checks_failed: number
  qa_pass_rate: number
}

export function getDashboardStats(signal?: AbortSignal) {
  return apiRequest<ApiDashboardStats>('/api/v1/stats/dashboard', { signal })
}
