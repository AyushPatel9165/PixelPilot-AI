import type { ApiQARun } from '../types/qa'
import { apiRequest, ApiError } from './client'

function base(projectId: string) {
  return `/api/v1/projects/${encodeURIComponent(projectId)}/qa`
}

export function submitQARun(projectId: string, signal?: AbortSignal) {
  return apiRequest<ApiQARun>(base(projectId), { method: 'POST', signal })
}

/** Latest QA run, or null when QA has never run for the project (404). */
export async function getLatestQARun(projectId: string, signal?: AbortSignal) {
  try {
    return await apiRequest<ApiQARun>(base(projectId), { signal })
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null
    }
    throw error
  }
}

export function getQARun(
  projectId: string,
  runId: string,
  signal?: AbortSignal,
) {
  return apiRequest<ApiQARun>(
    `${base(projectId)}/${encodeURIComponent(runId)}`,
    { signal },
  )
}
