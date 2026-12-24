import { apiRequest } from './client'

export type FigmaConnectionStatusKind =
  | 'not_configured'
  | 'connected'
  | 'invalid_token'
  | 'unreachable'

export interface ApiFigmaConnection {
  configured: boolean
  handle: string | null
  email: string | null
  status?: FigmaConnectionStatusKind
  message?: string | null
}

export interface ApiFigmaVerifyResult {
  file_key: string
  file_name: string | null
  version: string | null
  last_modified: string | null
  thumbnail_url: string | null
  role: string | null
}

export interface ApiFigmaPayloadFrame {
  name: string
  width: number
  background: string | null
  sections: { name: string; body: string }[]
}

export interface ApiFigmaPayload {
  schema: string
  generated_at: string
  project: { id?: string; name?: string }
  tokens: { colors: { name: string; value: string }[]; font: string }
  buttons: string[]
  frames: ApiFigmaPayloadFrame[]
  manifest_version: number
}

export interface ApiFigmaCreatedFrame {
  name: string
  width: number
  height: number | null
  node_id: string | null
  sections_created: number
  auto_layout_applied: boolean
}

export interface ApiFigmaGenerationReport {
  project_id: string
  recorded_at: string
  source: 'figma_desktop_plugin'
  status: 'completed' | 'partial' | 'failed'
  manifest_version: number | null
  file_name: string | null
  page_name: string | null
  page_id: string | null
  frames_created: ApiFigmaCreatedFrame[]
  sections_created: number
  components_created: number
  instances_created: number
  nodes_created: number
  auto_layout_status: 'applied' | 'partial' | 'unavailable' | 'not_verified'
  duration_ms: number
  failed_operations: string[]
  skipped_operations: string[]
  warnings: string[]
  error_message: string | null
}

/**
 * Resolve the backend payload endpoint URL for the Figma Desktop plugin.
 *
 * Uses VITE_API_BASE_URL when configured. When running under Vite's same-origin
 * dev proxy (empty VITE_API_BASE_URL), points the plugin explicitly at the
 * local FastAPI server (http://localhost:8000) rather than the frontend port
 * (5173), matching figma-plugin/manifest.json allowedDomains.
 */
export function getBackendPayloadUrl(projectId: string): string {
  const configured = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
  const base = configured || 'http://localhost:8000'
  return `${base}/api/v1/projects/${encodeURIComponent(projectId)}/figma/payload`
}

export async function getFigmaConnection(signal?: AbortSignal): Promise<ApiFigmaConnection> {
  const configured = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
  try {
    const response = await fetch(`${configured}/api/v1/figma/connection`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    })
    const body = (await response.json().catch(() => null)) as
      | (ApiFigmaConnection & { detail?: string })
      | null
    if (response.ok && body) {
      return body
    }
    const detail = typeof body?.detail === 'string' ? body.detail : ''
    if (response.status === 502 && (/\b(401|403)\b|rejected the token/i.test(detail))) {
      return {
        configured: true,
        handle: null,
        email: null,
        status: 'invalid_token',
        message: detail || 'FIGMA_API_TOKEN was rejected by Figma.',
      }
    }
    return {
      configured: false,
      handle: null,
      email: null,
      status: 'unreachable',
      message: detail || `Could not check Figma connection (HTTP ${response.status}).`,
    }
  } catch (error) {
    if (signal?.aborted) throw error
    return {
      configured: false,
      handle: null,
      email: null,
      status: 'unreachable',
      message: 'Could not reach the PixelPilot API. Check that the backend is running.',
    }
  }
}

export function verifyFigmaFile(projectId: string, signal?: AbortSignal) {
  return apiRequest<ApiFigmaVerifyResult>(
    `/api/v1/projects/${encodeURIComponent(projectId)}/figma/verify`,
    { method: 'POST', signal },
  )
}

export function getFigmaPayload(projectId: string, signal?: AbortSignal) {
  return apiRequest<ApiFigmaPayload | null>(
    `/api/v1/projects/${encodeURIComponent(projectId)}/figma/payload`,
    { signal },
  )
}

export function getFigmaReport(projectId: string, signal?: AbortSignal) {
  return apiRequest<ApiFigmaGenerationReport | null>(
    `/api/v1/projects/${encodeURIComponent(projectId)}/figma/report`,
    { signal },
  )
}
