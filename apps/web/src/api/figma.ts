import { apiRequest } from './client'

export interface ApiFigmaConnection {
  configured: boolean
  handle: string | null
  email: string | null
}

export interface ApiFigmaVerifyResult {
  file_key: string
  file_name: string | null
  version: string | null
  last_modified: string | null
  thumbnail_url: string | null
  role: string | null
}

export function getFigmaConnection(signal?: AbortSignal) {
  return apiRequest<ApiFigmaConnection>('/api/v1/figma/connection', { signal })
}

export function verifyFigmaFile(projectId: string, signal?: AbortSignal) {
  return apiRequest<ApiFigmaVerifyResult>(
    `/api/v1/projects/${encodeURIComponent(projectId)}/figma/verify`,
    { method: 'POST', signal },
  )
}
