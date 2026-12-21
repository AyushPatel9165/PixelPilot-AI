import type { ApiManifestImportResponse } from '../types/manifest'
import { apiRequest, ApiError } from './client'

function base(projectId: string) {
  return `/api/v1/projects/${encodeURIComponent(projectId)}/manifests`
}

/** Fetch the latest manifest, or null when none exists yet (404). */
export async function getLatestManifest(projectId: string, signal?: AbortSignal) {
  try {
    return await apiRequest<ApiManifestImportResponse>(
      `${base(projectId)}/latest`,
      { signal },
    )
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null
    }
    throw error
  }
}

export function generateDesignSystem(projectId: string, signal?: AbortSignal) {
  return apiRequest<ApiManifestImportResponse>(
    `${base(projectId)}/generate`,
    { method: 'POST', signal },
  )
}
