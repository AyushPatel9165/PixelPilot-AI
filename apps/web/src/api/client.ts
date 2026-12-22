import type { ApiValidationIssue } from '../types/api'

const REQUEST_TIMEOUT_MS = 15_000

type ApiErrorKind = 'configuration' | 'http' | 'network' | 'timeout'

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status: number | null
  readonly validationErrors: ApiValidationIssue[]

  constructor(
    message: string,
    kind: ApiErrorKind,
    status: number | null = null,
    validationErrors: ApiValidationIssue[] = [],
  ) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.validationErrors = validationErrors
  }
}

function getApiBaseUrl() {
  const configuredUrl = import.meta.env.VITE_API_BASE_URL
  if (configuredUrl === undefined) {
    throw new ApiError(
      'API URL is not configured. Copy apps/web/.env.example to .env and restart Vite.',
      'configuration',
    )
  }
  // An explicitly empty value means same-origin: the Vite dev server
  // proxies /api requests to the backend (see vite.config.ts).
  const trimmed = configuredUrl.trim()
  if (trimmed === '') {
    return ''
  }
  const url = trimmed

  try {
    const parsed = new URL(url)
    if (
      !['http:', 'https:'].includes(parsed.protocol) ||
      parsed.username.length > 0 ||
      parsed.password.length > 0
    ) {
      throw new Error('Unsupported API URL.')
    }
    return parsed.toString().replace(/\/+$/, '')
  } catch {
    throw new ApiError('API URL configuration is invalid.', 'configuration')
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function getErrorFromResponse(status: number, payload: unknown) {
  const detail = isRecord(payload) ? payload.detail : undefined
  const issues = isRecord(payload) && Array.isArray(payload.errors)
    ? payload.errors.filter((issue): issue is ApiValidationIssue => (
        isRecord(issue) &&
        Array.isArray(issue.loc) &&
        typeof issue.msg === 'string' &&
        typeof issue.type === 'string'
      ))
    : []
  const message = status >= 500
    ? 'The API could not complete the request. Please try again.'
    : typeof detail === 'string'
      ? detail
      : isRecord(detail) && typeof detail.message === 'string'
        ? detail.message
        : `The request failed with status ${status}.`

  return new ApiError(message, 'http', status, issues)
}

/** Absolute URL for a file download (same base rules as apiRequest). */
export function apiFileUrl(path: string): string {
  return `${getApiBaseUrl()}${path}`
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const baseUrl = getApiBaseUrl()
  const controller = new AbortController()
  const externalSignal = init.signal
  let timedOut = false
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  // Only JSON string bodies get the default content type — FormData and
  // other streams must set their own (multipart boundaries etc.).
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const abortFromCaller = () => controller.abort(externalSignal?.reason)
  if (externalSignal?.aborted) {
    abortFromCaller()
  } else {
    externalSignal?.addEventListener('abort', abortFromCaller, { once: true })
  }
  const timeoutId = window.setTimeout(() => {
    timedOut = true
    controller.abort()
  }, REQUEST_TIMEOUT_MS)

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    })

    const payload: unknown = await response.json().catch(() => undefined)
    if (!response.ok) {
      throw getErrorFromResponse(response.status, payload)
    }
    if (response.status === 204 || response.status === 205) {
      // No-content responses (e.g. DELETE) legitimately have no JSON body.
      return undefined as T
    }
    if (payload === undefined) {
      throw new ApiError('The API returned an unreadable response.', 'http', response.status)
    }
    return payload as T
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    if (externalSignal?.aborted) {
      throw error
    }
    if (timedOut) {
      throw new ApiError('The API request timed out. Please try again.', 'timeout')
    }
    throw new ApiError(
      'Could not reach the PixelPilot API. Check that the backend is running, then retry.',
      'network',
    )
  } finally {
    window.clearTimeout(timeoutId)
    externalSignal?.removeEventListener('abort', abortFromCaller)
  }
}

export function toApiError(error: unknown) {
  if (error instanceof ApiError) {
    return error
  }
  return new ApiError(
    'The request could not be completed. Please retry.',
    'network',
  )
}
