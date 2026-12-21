import { useCallback, useEffect, useState } from 'react'
import { ApiError, toApiError } from '../api/client'
import { getProject } from '../api/projects'
import type { ProjectWorkspace } from '../types/project'
import { toProjectWorkspace } from '../utils/projectApiAdapter'

type ProjectRequestState =
  | { key: string; status: 'loading' }
  | { key: string; status: 'invalid' }
  | { key: string; status: 'not-found' }
  | { key: string; status: 'error'; error: ApiError }
  | { key: string; status: 'success'; project: ProjectWorkspace }

type ProjectQueryResult =
  | { status: 'loading'; project: null; error: null; retry: () => void }
  | { status: 'invalid'; project: null; error: null; retry: () => void }
  | { status: 'not-found'; project: null; error: null; retry: () => void }
  | { status: 'error'; project: null; error: ApiError; retry: () => void }
  | { status: 'success'; project: ProjectWorkspace; error: null; retry: () => void }

export function useProject(projectId: string): ProjectQueryResult {
  const [retryCount, setRetryCount] = useState(0)
  const [state, setState] = useState<ProjectRequestState>({
    key: '',
    status: 'loading',
  })
  const requestKey = `${projectId}:${retryCount}`

  useEffect(() => {
    const controller = new AbortController()
    setState({ key: requestKey, status: 'loading' })

    void getProject(projectId, controller.signal)
      .then((project) => {
        if (!controller.signal.aborted) {
          setState({
            key: requestKey,
            status: 'success',
            project: toProjectWorkspace(project),
          })
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        if (error instanceof ApiError && error.status === 404) {
          setState({ key: requestKey, status: 'not-found' })
        } else if (error instanceof ApiError && error.status === 422) {
          setState({ key: requestKey, status: 'invalid' })
        } else {
          setState({ key: requestKey, status: 'error', error: toApiError(error) })
        }
      })

    return () => controller.abort()
  }, [projectId, requestKey])

  const retry = useCallback(() => setRetryCount((current) => current + 1), [])
  if (state.key !== requestKey || state.status === 'loading') {
    return { status: 'loading' as const, project: null, error: null, retry }
  }
  if (state.status === 'success') {
    return { status: 'success' as const, project: state.project, error: null, retry }
  }
  if (state.status === 'error') {
    return { status: 'error' as const, project: null, error: state.error, retry }
  }
  return { status: state.status, project: null, error: null, retry }
}
