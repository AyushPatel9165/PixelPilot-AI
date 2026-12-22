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

export interface GeneratedFileContents {
  path: string
  content: string
  size_bytes: number
}

/** Read one generated source file for the code preview panel. */
export function getGeneratedFile(
  projectId: string,
  path: string,
  signal?: AbortSignal,
) {
  const query = new URLSearchParams({ path })
  return apiRequest<GeneratedFileContents>(
    `/api/v1/projects/${encodeURIComponent(projectId)}/generation/file?${query}`,
    { signal },
  )
}
