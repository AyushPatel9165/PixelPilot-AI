import type { ApiActivityFeed } from '../types/activity'
import { apiRequest } from './client'

export function getActivityFeed(projectId: string, signal?: AbortSignal) {
  return apiRequest<ApiActivityFeed>(
    `/api/v1/projects/${encodeURIComponent(projectId)}/activity`,
    { signal },
  )
}
