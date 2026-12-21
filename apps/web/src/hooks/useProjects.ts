import { useCallback, useEffect, useState } from 'react'
import { listProjects } from '../api/projects'
import { toApiError, type ApiError } from '../api/client'
import type { ProjectListResponse } from '../types/api'

type ProjectsRequestState =
  | { key: string; status: 'loading' }
  | { key: string; status: 'error'; error: ApiError }
  | { key: string; status: 'success'; data: ProjectListResponse }

export function useProjects(page: number, pageSize: number) {
  const [retryCount, setRetryCount] = useState(0)
  const [state, setState] = useState<ProjectsRequestState>({
    key: '',
    status: 'loading',
  })
  const requestKey = `${page}:${pageSize}:${retryCount}`

  useEffect(() => {
    const controller = new AbortController()
    setState({ key: requestKey, status: 'loading' })

    void listProjects(page, pageSize, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ key: requestKey, status: 'success', data })
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({ key: requestKey, status: 'error', error: toApiError(error) })
        }
      })

    return () => controller.abort()
  }, [page, pageSize, requestKey])

  const retry = useCallback(() => setRetryCount((current) => current + 1), [])
  if (state.key !== requestKey || state.status === 'loading') {
    return { status: 'loading' as const, data: null, error: null, retry }
  }
  if (state.status === 'error') {
    return { status: 'error' as const, data: null, error: state.error, retry }
  }
  return { status: 'success' as const, data: state.data, error: null, retry }
}
