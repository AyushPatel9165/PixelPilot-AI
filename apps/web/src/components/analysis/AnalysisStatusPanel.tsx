import {
  AlertCircle,
  CheckCircle2,
  CircleDashed,
  LoaderCircle,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react'
import type { AnalysisWorkflowStatus } from '../../types/analysis'

interface AnalysisStatusPanelProps {
  status: AnalysisWorkflowStatus
  progress: number
  /** What will be / was analyzed: a URL, a fixture id, or null. */
  sourceLabel: string | null
  sourceKind: 'url' | 'fixture' | null
  errorMessage?: string | null
  canRetry: boolean
  onRun: () => void
  onCancel: () => void
  onRetry: () => void
  busy?: boolean
}

const buttonClassName =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-[#192233]'

const secondaryButtonClassName =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-control border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'

function StatusIcon({ status }: { status: AnalysisWorkflowStatus }) {
  if (status === 'analyzing') {
    return <LoaderCircle aria-hidden="true" size={18} className="animate-spin" />
  }
  if (status === 'completed') {
    return <CheckCircle2 aria-hidden="true" size={18} />
  }
  if (status === 'failed') {
    return <AlertCircle aria-hidden="true" size={18} />
  }
  if (status === 'ready') {
    return <Play aria-hidden="true" size={18} />
  }
  return <CircleDashed aria-hidden="true" size={18} />
}

function getStatusLabel(status: AnalysisWorkflowStatus) {
  switch (status) {
    case 'ready':
      return 'Ready to analyze'
    case 'analyzing':
      return 'Analysis in progress'
    case 'completed':
      return 'Analysis complete'
    case 'failed':
      return 'Analysis failed'
    default:
      return 'No analysis yet'
  }
}

function getStatusTone(status: AnalysisWorkflowStatus) {
  if (status === 'completed') {
    return 'border-green-300 bg-green-50 text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200'
  }
  if (status === 'failed') {
    return 'border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200'
  }
  if (status === 'analyzing') {
    return 'border-primary/30 bg-primary-subtle text-foreground'
  }
  return 'border-border bg-canvas text-foreground'
}

export function AnalysisStatusPanel({
  status,
  progress,
  sourceLabel,
  sourceKind,
  errorMessage,
  canRetry,
  onRun,
  onCancel,
  onRetry,
  busy = false,
}: AnalysisStatusPanelProps) {
  const sourceDescription = sourceKind === 'url' && sourceLabel
    ? `Target: ${sourceLabel}`
    : sourceKind === 'fixture'
      ? `Sample source: ${sourceLabel ?? 'fixture'}`
      : 'No website URL on this project yet.'

  return (
    <section
      aria-labelledby="analysis-status-heading"
      aria-live="polite"
      className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.12em] text-primary">ANALYSIS WORKFLOW</p>
          <h2 id="analysis-status-heading" className="mt-2 text-lg font-semibold text-foreground">
            {getStatusLabel(status)}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            {status === 'not-started' && `${sourceDescription} Run the analysis to extract structure, colors, typography and components from the source.`}
            {status === 'ready' && sourceDescription}
            {status === 'analyzing' && 'The backend is fetching and parsing the source. Progress updates come from the analysis job itself.'}
            {status === 'completed' && 'The result below was produced by the analysis engine from the actual source. Every value carries provenance metadata.'}
            {status === 'failed' && 'The analysis job reported a failure. Review the error below, then retry.'}
          </p>
        </div>

        <span className={`inline-flex w-fit shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${getStatusTone(status)}`}>
          <StatusIcon status={status} />
          {getStatusLabel(status)}
        </span>
      </div>

      {status === 'analyzing' && (
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between gap-3 text-xs text-muted">
            <span>Job progress</span>
            <span>{progress}%</span>
          </div>
          <div
            role="progressbar"
            aria-label="Analysis progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            className="h-2 overflow-hidden rounded-full bg-canvas"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {status === 'failed' && errorMessage && (
        <div
          role="alert"
          className="mt-5 rounded-control border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
        >
          <p className="font-semibold">Error details</p>
          <p className="mt-1 break-words leading-5">{errorMessage}</p>
        </div>
      )}

      <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center">
        {(status === 'not-started' || status === 'ready') && (
          <button
            type="button"
            onClick={onRun}
            disabled={busy}
            className={buttonClassName}
          >
            <Play aria-hidden="true" size={16} />
            {sourceKind === 'url' ? 'Run website analysis' : 'Run sample fixture analysis'}
          </button>
        )}
        {status === 'analyzing' && (
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className={secondaryButtonClassName}
          >
            <Square aria-hidden="true" size={14} />
            Cancel analysis
          </button>
        )}
        {status === 'completed' && (
          <button
            type="button"
            onClick={onRun}
            disabled={busy}
            className={buttonClassName}
          >
            <RotateCcw aria-hidden="true" size={16} />
            Run analysis again
          </button>
        )}
        {status === 'failed' && (
          <>
            <button
              type="button"
              onClick={canRetry ? onRetry : onRun}
              disabled={busy}
              className={buttonClassName}
            >
              <RotateCcw aria-hidden="true" size={16} />
              {canRetry ? 'Retry analysis' : 'Start a new analysis'}
            </button>
            {!canRetry && (
              <p className="text-xs leading-5 text-muted">
                Retry attempts are exhausted; a fresh run will be created instead.
              </p>
            )}
          </>
        )}
        {sourceKind === 'fixture' && status === 'not-started' && (
          <p className="text-xs leading-5 text-muted">
            This project has no website URL, so the bundled sample fixture will be analyzed.
          </p>
        )}
      </div>
    </section>
  )
}
