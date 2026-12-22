import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ImagePlus, CheckCircle2, RefreshCw } from 'lucide-react'
import { useLocation, useOutletContext } from 'react-router-dom'
import { cancelAnalysis, createAnalysis, getAnalysis, listAnalyses, retryAnalysis } from '../api/analyses'
import { toApiError } from '../api/client'
import { AnalysisSectionGrid } from '../components/analysis/AnalysisSectionGrid'
import { AnalysisStatusPanel } from '../components/analysis/AnalysisStatusPanel'
import { ProjectSummaryCard } from '../components/analysis/ProjectSummaryCard'
import {
  ACTIVE_ANALYSIS_STATUSES,
  type ApiAnalysis,
  type ApiAnalysisStatus,
  type AnalysisWorkflowStatus,
} from '../types/analysis'
import type { ProjectWorkspace } from '../types/project'
import { isProjectCreatedLocationState } from '../types/project'

const POLL_INTERVAL_MS = 400
const MAX_ATTEMPTS = 3

function toWorkflowStatus(status: ApiAnalysisStatus | null): AnalysisWorkflowStatus {
  switch (status) {
    case 'queued':
    case 'running':
    case 'retrying':
    case 'cancelling':
      return 'analyzing'
    case 'completed':
      return 'completed'
    case 'failed':
      return 'failed'
    default:
      return 'not-started'
  }
}

export function ProjectAnalysisPage() {
  const project = useOutletContext<ProjectWorkspace>()
  const { state: navigationState } = useLocation()
  const createdInThisNavigation =
    isProjectCreatedLocationState(navigationState) &&
    navigationState.projectName === project.name

  const [analysis, setAnalysis] = useState<ApiAnalysis | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const pollRef = useRef<number | null>(null)

  const hasUrl = Boolean(project.websiteUrl?.trim())
  const sourceKind: 'url' | 'fixture' = hasUrl ? 'url' : 'fixture'
  const sourceLabel = hasUrl ? project.websiteUrl.trim() : 'landing-v1 (bundled fixture)'

  const status = analysis ? toWorkflowStatus(analysis.status) : 'not-started'
  const isActive = analysis
    ? ACTIVE_ANALYSIS_STATUSES.includes(analysis.status)
    : false

  const loadLatest = useCallback(async () => {
    try {
      const response = await listAnalyses(project.id, 1, 1)
      setAnalysis(response.items[0] ?? null)
      setActionError(null)
    } catch (error) {
      setActionError(toApiError(error).message)
    } finally {
      setLoading(false)
    }
  }, [project.id])

  useEffect(() => {
    setLoading(true)
    void loadLatest()
  }, [loadLatest])

  // Poll the current analysis while the job is active.
  useEffect(() => {
    if (!analysis || !isActive) {
      if (pollRef.current !== null) {
        window.clearInterval(pollRef.current)
        pollRef.current = null
      }
      return
    }

    pollRef.current = window.setInterval(() => {
      void getAnalysis(project.id, analysis.id)
        .then((fresh) => setAnalysis(fresh))
        .catch(() => {
          // Transient poll failures are ignored; the next tick retries.
        })
    }, POLL_INTERVAL_MS)

    return () => {
      if (pollRef.current !== null) {
        window.clearInterval(pollRef.current)
        pollRef.current = null
      }
    }
  }, [analysis, isActive, project.id])

  async function runAnalysis() {
    setBusy(true)
    setActionError(null)
    try {
      const created = await createAnalysis(
        project.id,
        hasUrl
          ? { mode: 'restricted_live', fixture_id: null }
          : { mode: 'fixture', fixture_id: 'landing-v1' },
      )
      setAnalysis(created)
    } catch (error) {
      setActionError(toApiError(error).message)
    } finally {
      setBusy(false)
    }
  }

  async function cancelCurrent() {
    if (!analysis) return
    setBusy(true)
    setActionError(null)
    try {
      const updated = await cancelAnalysis(project.id, analysis.id)
      setAnalysis(updated)
    } catch (error) {
      setActionError(toApiError(error).message)
    } finally {
      setBusy(false)
    }
  }

  async function retryCurrent() {
    if (!analysis) return
    setBusy(true)
    setActionError(null)
    try {
      const updated = await retryAnalysis(project.id, analysis.id)
      setAnalysis(updated)
    } catch (error) {
      setActionError(toApiError(error).message)
    } finally {
      setBusy(false)
    }
  }

  const canRetry = analysis
    ? analysis.status === 'failed' && analysis.attempt_number < MAX_ATTEMPTS
    : false

  const progress = analysis
    ? analysis.status === 'queued'
      ? 5
      : analysis.status === 'retrying'
        ? 10
        : analysis.status === 'cancelling'
          ? Math.max(analysis.progress, 90)
          : analysis.progress
    : 0

  return (
    <div className="space-y-5">
      {createdInThisNavigation && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-3 rounded-control border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200"
        >
          <CheckCircle2 aria-hidden="true" size={18} className="mt-0.5 shrink-0" />
          <p>
            <span className="font-semibold">{project.name}</span> was saved to the project
            database. Start the analysis when you are ready.
          </p>
        </div>
      )}

      <header>
        <p className="text-xs font-semibold tracking-[0.12em] text-primary">
          GENERATION PIPELINE
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Website Analysis
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          Inspect structure, components, and responsive behavior.
        </p>
      </header>

      {actionError && (
        <div
          role="alert"
          className="rounded-control border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="break-words">{actionError}</p>
            <button
              type="button"
              onClick={() => void loadLatest()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-control border border-red-300 px-2.5 py-1 text-xs font-semibold hover:bg-red-100 dark:border-red-900 dark:hover:bg-red-950"
            >
              <RefreshCw aria-hidden="true" size={13} />
              Refresh
            </button>
          </div>
        </div>
      )}

      <ProjectSummaryCard project={project} />

      {loading ? (
        <section
          aria-busy="true"
          className="rounded-card border border-border bg-surface p-6 shadow-card"
        >
          <p className="flex items-center gap-2 text-sm text-muted">
            <RefreshCw aria-hidden="true" size={15} className="animate-spin" />
            Loading analysis state…
          </p>
        </section>
      ) : (
        <AnalysisStatusPanel
          status={status}
          progress={progress}
          sourceLabel={sourceLabel}
          sourceKind={sourceKind}
          errorMessage={
            analysis?.status === 'failed'
              ? analysis.error_message ||
                `${analysis.error_code ?? 'Unknown error'}: the analysis job failed.`
              : null
          }
          canRetry={canRetry}
          onRun={() => void runAnalysis()}
          onCancel={() => void cancelCurrent()}
          onRetry={() => void retryCurrent()}
          busy={busy}
        />
      )}

      {analysis && analysis.status === 'cancelled' && (
        <div
          role="status"
          className="rounded-control border border-border bg-canvas px-4 py-3 text-sm text-muted"
        >
          The previous run was cancelled. Start a new analysis whenever you are ready.
        </div>
      )}

      {analysis?.attempt_number && analysis.attempt_number > 1 && (
        <p className="text-xs text-muted">
          Attempt {analysis.attempt_number} of {MAX_ATTEMPTS}.
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <section className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-foreground">
                Reference preview
              </h2>
              <p className="mt-1 break-words text-xs text-muted">
                {project.name} · {sourceLabel}
              </p>
            </div>
          </div>
          {(() => {
            const withFile = project.screenshots.find(
              (screenshot) => screenshot.file_url,
            )
            return (
              <div className="mt-3 overflow-hidden rounded-control border border-border bg-canvas">
                {withFile?.file_url ? (
                  <img
                    src={withFile.file_url}
                    alt={`Reference screenshot: ${withFile.name}`}
                    className="aspect-[4/3] w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 px-4 text-center">
                    <ImagePlus aria-hidden="true" size={22} className="text-muted" />
                    <p className="text-xs font-medium text-foreground">
                      {project.screenshots.length > 0
                        ? `${project.screenshots.length} reference record${project.screenshots.length === 1 ? '' : 's'} on file`
                        : 'No visual reference yet'}
                    </p>
                    <p className="text-[11px] leading-4 text-muted">
                      {project.websiteUrl
                        ? 'Upload reference screenshots when creating a project to preview them here.'
                        : 'Add screenshots at create time to preview them here.'}
                    </p>
                  </div>
                )}
              </div>
            )
          })()}
          {project.screenshots.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {project.screenshots.map((screenshot, index) => (
                <li
                  key={`${screenshot.name}-${index}`}
                  title={`${screenshot.type} · ${screenshot.size} bytes`}
                  className="max-w-full truncate rounded-control border border-border bg-canvas px-2 py-1 text-[11px] text-muted"
                >
                  {screenshot.name}
                </li>
              ))}
            </ul>
          )}
        </section>
        <div className="min-w-0">
          <AnalysisSectionGrid result={analysis?.result ?? null} />
        </div>
      </div>
    </div>
  )
}
