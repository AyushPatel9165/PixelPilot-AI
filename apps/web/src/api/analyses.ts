import type {
  AnalysisListResponse,
  ApiAnalysis,
  CreateAnalysisRequest,
} from '../types/analysis'
import { apiRequest } from './client'

function base(projectId: string) {
  return `/api/v1/projects/${encodeURIComponent(projectId)}/analyses`
}

export function createAnalysis(
  projectId: string,
  payload: CreateAnalysisRequest,
  signal?: AbortSignal,
) {
  return apiRequest<ApiAnalysis>(base(projectId), {
    method: 'POST',
    body: JSON.stringify(payload),
    signal,
  })
}

export function listAnalyses(
  projectId: string,
  page: number,
  pageSize: number,
  signal?: AbortSignal,
) {
  const query = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  })
  return apiRequest<AnalysisListResponse>(`${base(projectId)}?${query}`, { signal })
}

export function getAnalysis(
  projectId: string,
  analysisId: string,
  signal?: AbortSignal,
) {
  return apiRequest<ApiAnalysis>(
    `${base(projectId)}/${encodeURIComponent(analysisId)}`,
    { signal },
  )
}

export function cancelAnalysis(
  projectId: string,
  analysisId: string,
  signal?: AbortSignal,
) {
  return apiRequest<ApiAnalysis>(
    `${base(projectId)}/${encodeURIComponent(analysisId)}/cancel`,
    { method: 'POST', signal },
  )
}

export function retryAnalysis(
  projectId: string,
  analysisId: string,
  signal?: AbortSignal,
) {
  return apiRequest<ApiAnalysis>(
    `${base(projectId)}/${encodeURIComponent(analysisId)}/retry`,
    { method: 'POST', signal },
  )
}
