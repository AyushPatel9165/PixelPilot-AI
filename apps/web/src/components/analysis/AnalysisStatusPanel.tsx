import {
  AlertCircle,
  CheckCircle2,
  CircleDashed,
  LoaderCircle,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import type { AnalysisWorkflowStatus } from '../../types/analysis'

interface AnalysisStatusPanelProps {
  status: AnalysisWorkflowStatus
  progress: number
  onPrepare: () => void
  onRunDemo: () => void
  onPreviewFailure: () => void
  onRetry: () => void
}

const buttonClassName =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-[#192233]'

function StatusIcon({ status }: { status: AnalysisWorkflowStatus }) {
  if (status === 'ready') {
    return <Sparkles aria-hidden="true" size={18} />
  }
  if (status === 'analyzing') {
    return <LoaderCircle aria-hidden="true" size={18} className="animate-spin" />
  }
  if (status === 'completed') {
    return <CheckCircle2 aria-hidden="true" size={18} />
  }
  if (status === 'failed') {
    return <AlertCircle aria-hidden="true" size={18} />
  }
  return <CircleDashed aria-hidden="true" size={18} />
}

function getStatusLabel(status: AnalysisWorkflowStatus) {
  switch (status) {
    case 'ready':
      return 'Ready to analyze'
    case 'analyzing':
      return 'Simulated analysis in progress'
    case 'completed':
      return 'Completed · Demo data'
    case 'failed':
      return 'Failed · Simulated'
    default:
      return 'Not started'
  }
}

function getStatusTone(status: AnalysisWorkflowStatus) {
  if (status === 'completed') {
    return 'border-green-300 bg-green-50 text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200'
  }
  if (status === 'failed') {
    return 'border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200'
  }
  if (status === 'ready') {
    return 'border-primary/30 bg-primary-subtle text-foreground'
  }
  return 'border-border bg-canvas text-foreground'
}

export function AnalysisStatusPanel({
  status,
  progress,
  onPrepare,
  onRunDemo,
  onPreviewFailure,
  onRetry,
}: AnalysisStatusPanelProps) {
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
            {status === 'not-started' && 'No analysis has started. Review the saved project setup to enter the demo workflow.'}
            {status === 'ready' && 'The project has a saved reference. This preview will only show simulated states and illustrative demo content.'}
            {status === 'analyzing' && 'A local progress animation is running. No website, browser, backend, or AI service is being contacted.'}
            {status === 'completed' && 'The demo preview is complete. The sections below contain illustrative content, not findings about your source.'}
            {status === 'failed' && 'This failure state is simulated for preview only. It does not indicate a problem with your website or project.'}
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
            <span>Simulated demo progress</span>
            <span>{progress}%</span>
          </div>
          <div
            role="progressbar"
            aria-label="Simulated analysis progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            className="h-2 overflow-hidden rounded-full bg-canvas"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center">
        {status === 'not-started' && (
          <button type="button" onClick={onPrepare} className={buttonClassName}>
            Review setup
          </button>
        )}
        {status === 'ready' && (
          <>
            <button type="button" onClick={onRunDemo} className={buttonClassName}>
              <Play aria-hidden="true" size={16} />
              Run demo preview
            </button>
            <button
              type="button"
              onClick={onPreviewFailure}
              className="inline-flex min-h-10 items-center justify-center rounded-control border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-canvas"
            >
              Preview simulated failure
            </button>
          </>
        )}
        {status === 'completed' && (
          <button type="button" onClick={onRunDemo} className={buttonClassName}>
            <RotateCcw aria-hidden="true" size={16} />
            Run demo again
          </button>
        )}
        {status === 'failed' && (
          <button type="button" onClick={onRetry} className={buttonClassName}>
            <RotateCcw aria-hidden="true" size={16} />
            Retry demo analysis
          </button>
        )}
        {status === 'ready' && (
          <p className="text-xs leading-5 text-muted">
            Demo-only controls; they do not inspect the website.
          </p>
        )}
      </div>
    </section>
  )
}
