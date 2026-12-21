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
            PROJECT WORKFLOW / AGENT ACTIVITY
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Agent Activity
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
            A newest-first timeline of everything the agent did on this
            project — derived from the real persisted records of every stage,
            not a demo log.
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
        <>
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
            <span>
              <strong className="text-foreground">{feed.total}</strong> event
              {feed.total === 1 ? '' : 's'} recorded
            </span>
            <span aria-hidden="true">·</span>
            <span>showing {feed.events.length} (newest first)</span>
          </div>

          <ol className="relative space-y-3 border-l border-border pl-5">
            {feed.events.map((event) => {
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
        </>
      ) : null}
    </div>
  )
}
