import type { ApiPipelineRun } from '../types/pipeline'
import { apiRequest, ApiError } from './client'

function base(projectId: string) {
  return `/api/v1/projects/${encodeURIComponent(projectId)}/pipeline`
}

export function startPipeline(
  projectId: string,
  payload: { mode: 'fixture' | 'restricted_live'; fixture_id?: string },
  signal?: AbortSignal,
) {
  return apiRequest<ApiPipelineRun>(base(projectId), {
    method: 'POST',
    body: JSON.stringify(payload),
    signal,
  })
}

/** Latest pipeline run, or null when none exists (404). */
export async function getLatestPipeline(projectId: string, signal?: AbortSignal) {
  try {
    return await apiRequest<ApiPipelineRun>(base(projectId), { signal })
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null
    }
    throw error
  }
}
