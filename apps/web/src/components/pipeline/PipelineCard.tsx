import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Code2,
  LoaderCircle,
  Palette,
  Play,
  RefreshCw,
  Search,
} from 'lucide-react'
import { Link, useOutletContext } from 'react-router-dom'
import { getLatestPipeline, startPipeline } from '../../api/pipeline'
import { toApiError } from '../../api/client'
import type {
  ApiPipelineRun,
  PipelineStageName,
  PipelineStageStatus,
} from '../../types/pipeline'
import type { ProjectWorkspace } from '../../types/project'

const STAGE_META: Record<
  PipelineStageName,
  { label: string; icon: typeof Circle; href: string }
> = {
  analysis: { label: 'Website Analysis', icon: Search, href: 'analysis' },
  'design-system': { label: 'Design System', icon: Palette, href: 'design-system' },
  code: { label: 'Code Generation', icon: Code2, href: 'code' },
  qa: { label: 'Validation & QA', icon: ClipboardCheck, href: 'qa' },
}

const ORDER: PipelineStageName[] = ['analysis', 'design-system', 'code', 'qa']

function stageIcon(status: PipelineStageStatus) {
  switch (status) {
    case 'completed':
      return (
        <CheckCircle2
          aria-hidden="true"
          size={16}
          className="text-green-600 dark:text-green-400"
        />
      )
    case 'running':
      return (
        <LoaderCircle
          aria-hidden="true"
          size={16}
          className="animate-spin text-primary"
        />
      )
    case 'failed':
      return (
        <AlertCircle
          aria-hidden="true"
          size={16}
          className="text-red-600 dark:text-red-400"
        />
      )
    default:
      return <Circle aria-hidden="true" size={16} className="text-muted" />
  }
}

export function PipelineCard() {
  const project = useOutletContext<ProjectWorkspace>()
  const hasLiveUrl = project.websiteUrl.trim().length > 0
  const [run, setRun] = useState<ApiPipelineRun | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  // null = the user has not picked a source yet → auto-select the live
  // URL when the project has one. A URL project must never silently
  // re-run the bundled demo fixture (that produced "Northstar Studio"
  // content on a Stripe project).
  const [mode, setMode] = useState<'fixture' | 'restricted_live' | null>(null)
  const effectiveMode: 'fixture' | 'restricted_live' =
    mode ?? (hasLiveUrl ? 'restricted_live' : 'fixture')
  const [error, setError] = useState<string | null>(null)
  const timerRef = useRef<number | null>(null)

  const load = useCallback(async () => {
    try {
      const latest = await getLatestPipeline(project.id)
      setRun(latest)
      setError(null)
    } catch (caught) {
      setError(toApiError(caught).message)
    } finally {
      setLoading(false)
    }
  }, [project.id])

  useEffect(() => {
    void load()
  }, [load])

  const active = run !== null && (run.status === 'queued' || run.status === 'running')
  useEffect(() => {
    if (!active) return
    timerRef.current = window.setTimeout(() => {
      void getLatestPipeline(project.id)
        .then((latest) => {
          if (latest) setRun(latest)
        })
        .catch(() => {
          /* transient poll error — retried next tick */
        })
    }, 800)
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    }
  }, [run, active, project.id])

  async function start() {
    setBusy(true)
    setError(null)
    try {
      const started = await startPipeline(project.id, {
        mode: effectiveMode,
        fixture_id: effectiveMode === 'fixture' ? 'landing-v1' : undefined,
      })
      setRun(started)
    } catch (caught) {
      setError(toApiError(caught).message)
    } finally {
      setBusy(false)
    }
  }

  const stageEntries = ORDER.map((name) => ({
    name,
    entry: run?.stages.find((s) => s.stage === name) ?? null,
  }))

  return (
    <section
      aria-labelledby="pipeline-heading"
      className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary-subtle text-primary">
            <Play aria-hidden="true" size={17} />
          </span>
          <div>
            <h2 id="pipeline-heading" className="text-base font-semibold text-foreground">
              One-click pipeline
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              Runs analysis → design system → code → QA in one go, using the
              same services as each stage. Progress saves per stage.
            </p>
          </div>
        </div>
        {run && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide ${
              run.status === 'completed'
                ? 'border border-green-300 bg-green-50 text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200'
                : run.status === 'failed'
                  ? 'border border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200'
                  : 'border border-primary/30 bg-primary-subtle text-foreground'
            }`}
          >
            {run.status === 'running' || run.status === 'queued' ? (
              <LoaderCircle aria-hidden="true" size={11} className="animate-spin" />
            ) : run.status === 'completed' ? (
              <CheckCircle2 aria-hidden="true" size={11} />
            ) : (
              <AlertCircle aria-hidden="true" size={11} />
            )}
            {run.status.toUpperCase()}
          </span>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-control border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
        >
          {error}
        </p>
      )}

      {loading ? (
        <p className="mt-4 flex items-center gap-2 text-xs text-muted">
          <RefreshCw aria-hidden="true" size={14} className="animate-spin" />
          Loading pipeline state…
        </p>
      ) : run === null ? (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="text-xs font-medium text-foreground">
            Analysis source
            <select
              value={effectiveMode}
              onChange={(event) =>
                setMode(event.target.value as 'fixture' | 'restricted_live')
              }
              className="mt-1.5 min-h-10 rounded-control border border-border bg-canvas px-3 py-2 text-sm text-foreground"
            >
              <option value="fixture">Demo fixture (landing-v1)</option>
              <option value="restricted_live" disabled={!hasLiveUrl}>
                Live website URL {!hasLiveUrl && '— set website URL first'}
              </option>
            </select>
          </label>
          <button
            type="button"
            onClick={() => void start()}
            disabled={busy}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60 dark:text-[#192233]"
          >
            <Play aria-hidden="true" size={15} />
            {busy ? 'Starting…' : 'Run full pipeline'}
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <ol className="grid gap-2 sm:grid-cols-2">
            {stageEntries.map(({ name, entry }, index) => {
              const meta = STAGE_META[name]
              const Icon = meta.icon
              const status = entry?.status ?? 'pending'
              return (
                <li
                  key={name}
                  className="flex min-w-0 items-center gap-3 rounded-control border border-border bg-canvas px-3 py-2.5"
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-control bg-surface text-primary">
                    <Icon aria-hidden="true" size={14} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-foreground">
                      {index + 1}. {meta.label}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-muted">
                      {entry?.detail ??
                        (status === 'pending' ? 'waiting…' : status)}
                    </p>
                  </div>
                  {stageIcon(status)}
                  {status === 'completed' && (
                    <Link
                      to={`/projects/${encodeURIComponent(project.id)}/${meta.href}`}
                      className="shrink-0 text-[11px] font-semibold text-primary hover:underline"
                    >
                      open
                    </Link>
                  )}
                </li>
              )
            })}
          </ol>

          {run.status === 'failed' && run.error_message && (
            <div
              role="alert"
              className="rounded-control border border-red-300 bg-red-50 px-3 py-2.5 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
            >
              <p className="font-semibold">{run.error_code ?? 'Pipeline failed'}</p>
              <p className="mt-1 break-words leading-5">{run.error_message}</p>
            </div>
          )}

          {(run.status === 'completed' || run.status === 'failed') && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void start()}
                disabled={busy}
                className="inline-flex min-h-9 items-center justify-center gap-2 rounded-control border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-surface disabled:opacity-60"
              >
                <RefreshCw aria-hidden="true" size={13} />
                {busy ? 'Starting…' : run.status === 'completed' ? 'Run again' : 'Retry pipeline'}
              </button>
              {run.status === 'completed' && (
                <Link
                  to={`/projects/${encodeURIComponent(project.id)}/qa`}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  View QA report →
                </Link>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
