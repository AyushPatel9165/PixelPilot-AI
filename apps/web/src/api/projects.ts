import type {
  ApiProject,
  CreateProjectRequest,
  ProjectListResponse,
  UpdateProjectRequest,
} from '../types/api'
import { apiRequest } from './client'

export function createProject(
  payload: CreateProjectRequest,
  signal?: AbortSignal,
) {
  return apiRequest<ApiProject>('/api/v1/projects', {
    method: 'POST',
    body: JSON.stringify(payload),
    signal,
  })
}

export function listProjects(
  page: number,
  pageSize: number,
  signal?: AbortSignal,
) {
  const query = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  })
  return apiRequest<ProjectListResponse>(`/api/v1/projects?${query}`, { signal })
}

export function getProject(projectId: string, signal?: AbortSignal) {
  return apiRequest<ApiProject>(
    `/api/v1/projects/${encodeURIComponent(projectId)}`,
    { signal },
  )
}

export interface UploadedScreenshot {
  id: string | null
  name: string
  type: string
  size: number
  file_url: string | null
}

/** Upload real screenshot bytes (multipart) — stored locally by the API. */
export function uploadScreenshot(
  projectId: string,
  file: File,
  signal?: AbortSignal,
) {
  const form = new FormData()
  form.append('file', file)
  return apiRequest<UploadedScreenshot>(
    `/api/v1/projects/${encodeURIComponent(projectId)}/screenshots/upload`,
    { method: 'POST', body: form, signal },
  )
}

/** Delete a project (204 No Content on success). */
export function deleteProject(projectId: string, signal?: AbortSignal) {
  return apiRequest<void>(
    `/api/v1/projects/${encodeURIComponent(projectId)}`,
    { method: 'DELETE', signal },
  )
}

export function updateProject(
  projectId: string,
  payload: UpdateProjectRequest,
  signal?: AbortSignal,
) {
  return apiRequest<ApiProject>(
    `/api/v1/projects/${encodeURIComponent(projectId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
      signal,
    },
  )
}
