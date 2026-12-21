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
