import { Ban, Play, RotateCcw, RotateCw } from 'lucide-react'
import type { GenerationStatus } from '../../types/figmaGeneration'

interface GenerationControlsProps {
  status: GenerationStatus
  canStart: boolean
  feedback: string
  error?: string
  onStart: () => void
  onCancel: () => void
  onRetry: () => void
  onReset: () => void
}

const primaryButtonClass =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 dark:text-[#192233]'
const secondaryButtonClass =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-control border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50'

export function GenerationControls({
  status,
  canStart,
  feedback,
  error,
  onStart,
  onCancel,
  onRetry,
  onReset,
}: GenerationControlsProps) {
  return (
    <section
      aria-labelledby="generation-controls-heading"
      className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="generation-controls-heading" className="text-base font-semibold text-foreground">
            Generation Controls
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted">
            Controls run a local timer only. They never call Figma or create a file.
          </p>
        </div>
        <span className="w-fit rounded-full border border-border bg-canvas px-2.5 py-1 text-xs font-medium capitalize text-foreground">
          {status.replaceAll('-', ' ')}
        </span>
      </div>

      <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:flex-wrap">
        <button
          type="button"
          onClick={onStart}
          disabled={!canStart || status === 'running' || status === 'failed'}
          className={primaryButtonClass}
        >
          <Play aria-hidden="true" size={15} />
          Start Generation
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={status !== 'running'}
          className={secondaryButtonClass}
        >
          <Ban aria-hidden="true" size={15} />
          Cancel Generation
        </button>
        <button
          type="button"
          onClick={onRetry}
          disabled={status !== 'failed'}
          className={secondaryButtonClass}
        >
          <RotateCw aria-hidden="true" size={15} />
          Retry Failed Generation
        </button>
        <button type="button" onClick={onReset} className={secondaryButtonClass}>
          <RotateCcw aria-hidden="true" size={15} />
          Reset Demo Workflow
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-control border border-red-300 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </p>
      )}
      {feedback && (
        <p role="status" aria-live="polite" className="mt-3 rounded-control bg-primary-subtle px-3 py-2 text-xs leading-5 text-foreground">
          {feedback}
        </p>
      )}
    </section>
  )
}
