import type { ApiGenerationRun } from '../types/generation'
import { apiRequest, ApiError } from './client'

function base(projectId: string) {
  return `/api/v1/projects/${encodeURIComponent(projectId)}/generation`
}

export function generateCode(projectId: string, signal?: AbortSignal) {
  return apiRequest<ApiGenerationRun>(base(projectId), {
    method: 'POST',
    signal,
  })
}

/** Latest run, or null when the project has never generated code (404). */
export async function getLatestGeneration(projectId: string, signal?: AbortSignal) {
  try {
    return await apiRequest<ApiGenerationRun>(base(projectId), { signal })
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null
    }
    throw error
  }
}

export function getGeneration(
  projectId: string,
  runId: string,
  signal?: AbortSignal,
) {
  return apiRequest<ApiGenerationRun>(
    `${base(projectId)}/${encodeURIComponent(runId)}`,
    { signal },
  )
}
