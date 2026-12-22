import { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Code2,
  FolderKanban,
  LoaderCircle,
  Palette,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react'
import { useOutletContext } from 'react-router-dom'
import { getActivityFeed } from '../api/activity'
import { toApiError } from '../api/client'
import type {
  ActivityStage,
  ApiActivityEvent,
  ApiActivityFeed,
} from '../types/activity'
import type { ProjectWorkspace } from '../types/project'

const STAGE_META: Record<
  ActivityStage,
  { label: string; icon: typeof Circle; chip: string }
> = {
  project: {
    label: 'Project',
    icon: FolderKanban,
    chip: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  analysis: {
    label: 'Website Analysis',
    icon: Search,
    chip: 'bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300',
  },
  'design-system': {
    label: 'Design System',
    icon: Palette,
    chip:
      'bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300',
  },
  code: {
    label: 'Code Generation',
    icon: Code2,
    chip: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-300',
  },
  qa: {
    label: 'Validation & QA',
    icon: ShieldCheck,
    chip: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  },
}

function statusIcon(status: ApiActivityEvent['status']) {
  if (status === 'success') {
    return (
      <CheckCircle2
        aria-hidden="true"
        size={15}
        className="text-green-600 dark:text-green-400"
      />
    )
  }
  if (status === 'error') {
    return (
      <AlertCircle
        aria-hidden="true"
        size={15}
        className="text-red-600 dark:text-red-400"
      />
    )
  }
  return (
    <Circle
      aria-hidden="true"
      size={15}
      className="text-muted"
      fill="currentColor"
    />
  )
}

function formatStamp(iso: string) {
  const date = new Date(iso)
  return date.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export function ProjectActivityPage() {
  const project = useOutletContext<ProjectWorkspace>()
  const [feed, setFeed] = useState<ApiActivityFeed | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [stageFilter, setStageFilter] = useState<'all' | ActivityStage>('all')

  const load = useCallback(async () => {
    try {
      const data = await getActivityFeed(project.id)
      setFeed(data)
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

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.12em] text-primary">
            OPERATIONS
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Agent Activity
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          Follow agent execution, retries, and project events.
        </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-control border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-canvas disabled:opacity-50"
        >
          <RefreshCw aria-hidden="true" size={15} />
          Refresh
        </button>
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-control border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
        >
          <AlertCircle aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {loading && !feed ? (
        <p
          aria-busy="true"
          className="flex items-center gap-2 rounded-card border border-border bg-surface px-4 py-4 text-sm text-muted shadow-card"
        >
          <LoaderCircle aria-hidden="true" size={15} className="animate-spin" />
          Loading activity…
        </p>
      ) : feed ? (
        (() => {
          const visibleEvents =
            stageFilter === 'all'
              ? feed.events
              : feed.events.filter((event) => event.stage === stageFilter)
          const latest = feed.events[0] ?? null
          const recentErrors = feed.events.filter(
            (event) => event.status === 'error',
          ).length
          const latestStage = latest ? STAGE_META[latest.stage] : null
          const statusLabel = latest
            ? latest.status === 'error'
              ? 'Failed'
              : latest.status === 'success'
                ? 'Completed'
                : 'In progress'
            : '—'
          return (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-6">
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
            <span>
              <strong className="text-foreground">{feed.total}</strong> event
              {feed.total === 1 ? '' : 's'} recorded
            </span>
            <span aria-hidden="true">·</span>
            <span>showing {visibleEvents.length} (newest first)</span>
            <label className="ml-auto inline-flex items-center gap-1.5">
              <span className="text-muted">Stage</span>
              <select
                value={stageFilter}
                onChange={(event) =>
                  setStageFilter(
                    event.target.value as 'all' | ActivityStage,
                  )
                }
                className="rounded-control border border-border bg-canvas px-2 py-1 text-[11px] font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <option value="all">All events</option>
                {(Object.keys(STAGE_META) as ActivityStage[]).map((stage) => (
                  <option key={stage} value={stage}>
                    {STAGE_META[stage].label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <ol className="relative space-y-3 border-l border-border pl-5">
            {visibleEvents.map((event) => {
              const meta = STAGE_META[event.stage]
              const Icon = meta.icon
              return (
                <li key={event.id} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[27px] top-3 grid size-4 place-items-center rounded-full bg-surface ring-2 ring-border"
                  />
                  <article className="rounded-card border border-border bg-surface p-3 shadow-card sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${meta.chip}`}
                        >
                          <Icon aria-hidden="true" size={12} />
                          {meta.label}
                        </span>
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                          {event.event}
                        </span>
                        {statusIcon(event.status)}
                      </div>
                      <time
                        dateTime={event.at}
                        className="text-[11px] tabular-nums text-muted"
                      >
                        {formatStamp(event.at)}
                      </time>
                    </div>
                    <p className="mt-2 break-words text-sm leading-6 text-foreground">
                      {event.message}
                    </p>
                  </article>
                </li>
              )
            })}
          </ol>
          </div>
          <aside className="min-w-0 space-y-4 lg:sticky lg:top-20 lg:self-start">
            <section className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
              <div className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-control bg-primary-subtle text-primary">
                  {latestStage ? (
                    <latestStage.icon aria-hidden="true" size={15} />
                  ) : (
                    <Circle aria-hidden="true" size={15} />
                  )}
                </span>
                <h2 className="text-sm font-semibold text-foreground">
                  Current task
                </h2>
              </div>
              <dl className="mt-4 space-y-3 text-xs">
                <div>
                  <dt className="text-muted">Project</dt>
                  <dd className="mt-1 break-words font-medium text-foreground">
                    {project.name}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Stage</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    {latestStage ? latestStage.label : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Status</dt>
                  <dd className="mt-1">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        statusLabel === 'In progress'
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                          : statusLabel === 'Failed'
                            ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                            : statusLabel === 'Completed'
                              ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300'
                              : 'bg-canvas text-muted'
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Logs</dt>
                  <dd className="mt-1 space-y-1.5">
                    {feed.events.slice(0, 3).map((event) => (
                      <p
                        key={event.id}
                        className="break-words rounded-control bg-canvas px-2 py-1.5 leading-4 text-foreground"
                      >
                        {event.message}
                      </p>
                    ))}
                    {feed.events.length === 0 && (
                      <p className="text-muted">No events recorded yet.</p>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Errors &amp; retries</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    {recentErrors > 0
                      ? `${recentErrors} recent error${recentErrors === 1 ? '' : 's'} · automatic retries enabled`
                      : 'No current errors · automatic retries enabled'}
                  </dd>
                </div>
              </dl>
            </section>
          </aside>
        </div>
          )
        })()
      ) : null}
    </div>
  )
}
