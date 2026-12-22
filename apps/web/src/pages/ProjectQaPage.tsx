import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleMinus,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Wrench,
} from 'lucide-react'
import { Link, useOutletContext } from 'react-router-dom'
import { getLatestQARun, submitQARun } from '../api/qa'
import { getLatestGeneration } from '../api/generations'
import { toApiError } from '../api/client'
import type { ApiQACheck, ApiQARun, QACheckStatus } from '../types/qa'
import type { ProjectWorkspace } from '../types/project'

const ACTIVE_STATUSES = new Set(['queued', 'running'])

function checkIcon(status: QACheckStatus) {
  switch (status) {
    case 'passed':
      return (
        <CheckCircle2
          aria-hidden="true"
          size={17}
          className="shrink-0 text-green-600 dark:text-green-400"
        />
      )
    case 'failed':
      return (
        <AlertCircle
          aria-hidden="true"
          size={17}
          className="shrink-0 text-red-600 dark:text-red-400"
        />
      )
    default:
      return (
        <CircleMinus
          aria-hidden="true"
          size={17}
          className="shrink-0 text-muted"
        />
      )
  }
}

function statusBadge(run: ApiQARun) {
  switch (run.status) {
    case 'completed':
      return run.failed_count === 0 ? (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-green-300 bg-green-50 px-3 py-1 text-xs font-semibold text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200">
          <CheckCircle2 aria-hidden="true" size={14} />
          All checks passed
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertCircle aria-hidden="true" size={14} />
          {run.failed_count} failed
        </span>
      )
    case 'failed':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-red-50 px-3 py-1 text-xs font-semibold text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          <AlertCircle aria-hidden="true" size={14} />
          Run failed
        </span>
      )
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary-subtle px-3 py-1 text-xs font-semibold text-foreground">
          <LoaderCircle aria-hidden="true" size={14} className="animate-spin" />
          {run.status === 'queued' ? 'Queued' : 'Running checks…'}
        </span>
      )
  }
}

function CheckRow({ check }: { check: ApiQACheck }) {
  const [open, setOpen] = useState(check.status === 'failed')
  const hasMore = Boolean(check.details || check.suggestion)
  return (
    <li className="rounded-control border border-border bg-canvas px-3 py-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          {checkIcon(check.status)}
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">{check.name}</p>
            <p className="mt-0.5 break-words text-xs leading-5 text-muted">
              {check.message}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="text-[11px] tabular-nums text-muted">
            {check.duration_ms}ms
          </span>
          {hasMore && (
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              aria-expanded={open}
              aria-label={open ? 'Hide details' : 'Show details'}
              className="grid size-7 place-items-center rounded-control text-muted hover:bg-surface hover:text-foreground"
            >
              {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
            </button>
          )}
        </div>
      </div>
      {open && hasMore && (
        <div className="mt-2 space-y-2 pl-7">
          {check.suggestion && (
            <p className="rounded-control border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <span className="font-semibold">Suggestion: </span>
              {check.suggestion}
            </p>
          )}
          {check.details && (
            <pre className="max-h-56 overflow-auto rounded-control border border-border bg-surface px-3 py-2 text-[11px] leading-4 text-muted">
              {check.details}
            </pre>
          )}
        </div>
      )}
    </li>
  )
}

export function ProjectQaPage() {
  const project = useOutletContext<ProjectWorkspace>()
  const [run, setRun] = useState<ApiQARun | null>(null)
  const [hasGeneration, setHasGeneration] = useState(true)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const timerRef = useRef<number | null>(null)

  const load = useCallback(async () => {
    try {
      const [latestRun, generation] = await Promise.all([
        getLatestQARun(project.id),
        getLatestGeneration(project.id),
      ])
      setRun(latestRun)
      setHasGeneration(generation !== null)
      setError(null)
    } catch (caught) {
      setError(toApiError(caught).message)
    } finally {
      setLoading(false)
    }
  }, [project.id])

  useEffect(() => {
    setLoading(true)
    void load()
  }, [load])

  // Poll while the run is active.
  useEffect(() => {
    if (!run || !ACTIVE_STATUSES.has(run.status)) {
      return
    }
    timerRef.current = window.setTimeout(() => {
      void getLatestQARun(project.id)
        .then((latest) => {
          if (latest) setRun(latest)
        })
        .catch(() => {
          /* transient poll error — next tick retries */
        })
    }, 700)
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    }
  }, [run, project.id])

  async function runQa() {
    setBusy(true)
    setError(null)
    try {
      const started = await submitQARun(project.id)
      setRun(started)
    } catch (caught) {
      const apiError = toApiError(caught)
      if (apiError.status === 404) {
        setHasGeneration(false)
      }
      setError(apiError.message)
    } finally {
      setBusy(false)
    }
  }

  const isActive = run !== null && ACTIVE_STATUSES.has(run.status)
  const visualCheck =
    run?.checks.find((check) => check.id === 'browser_ui_compare') ?? null
  const passed = run?.passed_count ?? 0
  const failed = run?.failed_count ?? 0
  const skipped = run?.skipped_count ?? 0

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.12em] text-primary">
            GENERATION PIPELINE
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Validation &amp; QA
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          Review checks, compare layouts, and resolve failures.
        </p>
        </div>
        <button
          type="button"
          onClick={() => void runQa()}
          disabled={busy || loading || isActive}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 dark:text-[#192233]"
        >
          <ShieldCheck aria-hidden="true" size={16} />
          {busy || isActive ? 'QA running…' : run ? 'Re-run QA' : 'Run QA'}
        </button>
      </header>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-3 rounded-control border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
        >
          <p className="flex min-w-0 items-start gap-2 break-words">
            <AlertCircle aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
            {error}
          </p>
          {!hasGeneration && (
            <Link
              to={`/projects/${project.id}/code`}
              className="shrink-0 rounded-control border border-red-300 px-3 py-1 text-xs font-semibold hover:bg-red-100 dark:border-red-900 dark:hover:bg-red-950"
            >
              Open Code Generation
            </Link>
          )}
        </div>
      )}

      {loading ? (
        <p
          aria-busy="true"
          className="flex items-center gap-2 rounded-card border border-border bg-surface px-4 py-4 text-sm text-muted shadow-card"
        >
          <RefreshCw aria-hidden="true" size={15} className="animate-spin" />
          Loading QA state…
        </p>
      ) : !hasGeneration ? (
        <section className="rounded-card border border-dashed border-border bg-surface px-6 py-10 text-center shadow-card">
          <span className="mx-auto grid size-12 place-items-center rounded-control bg-primary-subtle text-primary">
            <ShieldCheck aria-hidden="true" size={22} />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-foreground">
            No generated application yet
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted">
            QA validates the generated source. Run code generation first.
          </p>
          <Link
            to={`/projects/${project.id}/code`}
            className="mt-5 inline-flex min-h-10 items-center justify-center rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover dark:text-[#192233]"
          >
            Open Code Generation
          </Link>
        </section>
      ) : !run ? (
        <section className="rounded-card border border-dashed border-border bg-surface px-6 py-10 text-center shadow-card">
          <span className="mx-auto grid size-12 place-items-center rounded-control bg-primary-subtle text-primary">
            <ShieldCheck aria-hidden="true" size={22} />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-foreground">
            No QA run yet
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted">
            Validate the generated application: structure, tokens, routes,
            secrets, dependencies, type check, build — plus auto-fix where it is
            safe to do so.
          </p>
          <button
            type="button"
            onClick={() => void runQa()}
            disabled={busy}
            className="mt-5 inline-flex min-h-10 items-center justify-center gap-2 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60 dark:text-[#192233]"
          >
            <ShieldCheck aria-hidden="true" size={16} />
            {busy ? 'Starting…' : 'Run QA'}
          </button>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-6">
          <section className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold tracking-[0.12em] text-primary">
                  QA REPORT
                </p>
                <h2 className="mt-1 text-lg font-semibold text-foreground">
                  {passed} passed · {failed} failed · {skipped} skipped
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Created {new Date(run.created_at).toLocaleString()}
                  {run.finished_at &&
                    ` · finished ${new Date(run.finished_at).toLocaleString()}`}
                  {' · auto-fix attempts: '}
                  {run.fix_attempts}/2
                </p>
              </div>
              {statusBadge(run)}
            </div>

            {run.status === 'failed' && run.error_message && (
              <div
                role="alert"
                className="mt-4 rounded-control border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
              >
                <p className="font-semibold">{run.error_code ?? 'QA run failed'}</p>
                <p className="mt-1 break-words leading-5">{run.error_message}</p>
              </div>
            )}
          </section>

          {isActive && (
            <p
              role="status"
              className="flex items-center gap-2 rounded-card border border-primary/30 bg-primary-subtle px-4 py-3 text-sm font-medium text-foreground"
            >
              <LoaderCircle aria-hidden="true" size={15} className="animate-spin" />
              Checks are executing — including dependency install, type check and
              build. This can take a minute.
            </p>
          )}

          {run.checks.length > 0 && (
            <section className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
              <h2 className="text-sm font-semibold text-foreground">Checks</h2>
              <ul className="mt-3 space-y-2">
                {run.checks.map((check) => (
                  <CheckRow key={check.id} check={check} />
                ))}
              </ul>
            </section>
          )}

          {run.fixes_applied.length > 0 && (
            <section className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
              <div className="flex items-center gap-2">
                <Wrench aria-hidden="true" size={16} className="text-primary" />
                <h2 className="text-sm font-semibold text-foreground">
                  Auto-fix log (controlled, max 2 attempts)
                </h2>
              </div>
              <ul className="mt-3 space-y-2">
                {run.fixes_applied.map((fix, index) => (
                  <li
                    key={`${fix.check_id}-${fix.attempt}-${index}`}
                    className="rounded-control border border-border bg-canvas px-3 py-2 text-xs leading-5"
                  >
                    <span className="font-mono font-semibold text-foreground">
                      [{fix.result}] attempt {fix.attempt}: {fix.fix}
                    </span>{' '}
                    <span className="text-muted">
                      — check “{fix.check_id}”
                      {fix.note ? `: ${fix.note}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          </div>
          <aside className="min-w-0 space-y-4 lg:sticky lg:top-20 lg:self-start">
            <section className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-foreground">
                  Visual comparison &amp; fixes
                </h2>
                {visualCheck && (
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      visualCheck.status === 'passed'
                        ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300'
                        : visualCheck.status === 'failed'
                          ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                          : 'bg-canvas text-muted'
                    }`}
                  >
                    {visualCheck.status === 'passed'
                      ? 'Passed'
                      : visualCheck.status === 'failed'
                        ? 'Needs fix'
                        : 'Skipped'}
                  </span>
                )}
              </div>
              <dl className="mt-4 space-y-3 text-xs">
                <div>
                  <dt className="text-muted">Reference</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    Mobile · 390 px
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Detected issue</dt>
                  <dd className="mt-1 break-words font-medium text-foreground">
                    {visualCheck && visualCheck.status === 'failed'
                      ? visualCheck.message
                      : 'No visual issues detected'}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Retry policy</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    Automatic fix available · max 2 attempts
                  </dd>
                </div>
              </dl>
              <button
                type="button"
                onClick={() => void runQa()}
                disabled={busy || loading || isActive}
                className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-control border border-primary/40 bg-primary-subtle px-4 text-sm font-semibold text-foreground transition-colors hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
              >
                <Wrench aria-hidden="true" size={15} className="text-primary" />
                {busy || isActive ? 'Fix cycle running…' : 'Apply automatic fix'}
              </button>
              <p className="mt-2 text-[11px] leading-4 text-muted">
                Runs a fresh QA pass with the bounded automatic fix cycle
                (max 2 attempts, logged in the Auto-fix log).
              </p>
            </section>
          </aside>
        </div>
      )}
    </div>
  )
}
