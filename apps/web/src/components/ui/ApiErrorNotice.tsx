import type { ReactNode } from 'react'
import type { ApiError } from '../../api/client'

interface ApiErrorNoticeProps {
  error: ApiError
  title?: string
  onRetry: () => void
  children?: ReactNode
}

export function ApiErrorNotice({
  error,
  title = 'Could not load data',
  onRetry,
  children,
}: ApiErrorNoticeProps) {
  return (
    <div
      role="alert"
      className="rounded-control border border-red-300 bg-red-50 px-4 py-4 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
    >
      <h2 className="text-sm font-semibold">{title}</h2>
      <p className="mt-1 break-words text-xs leading-5">{error.message}</p>
      {children}
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 inline-flex min-h-9 items-center justify-center rounded-control border border-current px-3 py-1.5 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/5"
      >
        Retry
      </button>
    </div>
  )
}
