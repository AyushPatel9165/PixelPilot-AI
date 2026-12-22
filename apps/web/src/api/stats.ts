import { apiRequest } from './client'

export interface ApiDailyBucket {
  date: string
  count: number
}

export interface ApiRecentEvent {
  project_id: string
  project_name: string
  stage: string
  status: string
  message: string
  at: string
}

export interface ApiDashboardStats {
  projects_total: number
  projects_created_last7_days: number
  analyses_completed: number
  analyses_active: number
  manifests_total: number
  generation_runs_completed: number
  files_generated: number
  qa_runs_completed: number
  qa_checks_passed: number
  qa_checks_failed: number
  qa_pass_rate: number
  projects_created_daily: ApiDailyBucket[]
  generations_completed_daily: ApiDailyBucket[]
  recent_events: ApiRecentEvent[]
}

export function getDashboardStats(signal?: AbortSignal) {
  return apiRequest<ApiDashboardStats>('/api/v1/stats/dashboard', { signal })
}
