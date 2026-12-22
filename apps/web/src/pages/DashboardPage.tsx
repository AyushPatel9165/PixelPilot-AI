import { useEffect, useState } from 'react'
import { ArrowRight, Plus, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ApiErrorNotice } from '../components/ui/ApiErrorNotice'
import { MetricCard } from '../components/dashboard/MetricCard'
import { RecentProjects } from '../components/dashboard/RecentProjects'
import { GenerationOverview } from '../components/dashboard/GenerationOverview'
import { useProjects } from '../hooks/useProjects'
import { deleteProject } from '../api/projects'
import {
  getDashboardStats,
  type ApiDashboardStats,
  type ApiRecentEvent,
} from '../api/stats'
import type { DashboardMetric } from '../data/dashboard'
import { toProjectWorkspace } from '../utils/projectApiAdapter'

const PROJECTS_PER_PAGE = 8

const STAGE_LABELS: Record<string, string> = {
  analysis: 'Website analysis',
  'design-system': 'Design system',
  code: 'Code generation',
  qa: 'Validation & QA',
  pipeline: 'Full pipeline',
}

function formatEventTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const today = new Date()
  const sameDay = date.toDateString() === today.toDateString()
  if (sameDay) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

export function DashboardPage() {
  const [page, setPage] = useState(1)
  const projectsQuery = useProjects(page, PROJECTS_PER_PAGE)
  const [stats, setStats] = useState<ApiDashboardStats | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    void getDashboardStats(controller.signal)
      .then(setStats)
      .catch(() => {
        // Metrics are supplementary — the dashboard still works without them.
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (
      projectsQuery.status === 'success' &&
      projectsQuery.data.pages > 0 &&
      page > projectsQuery.data.pages
    ) {
      setPage(projectsQuery.data.pages)
    }
  }, [page, projectsQuery])

  const projects = projectsQuery.status === 'success'
    ? projectsQuery.data.items.map(toProjectWorkspace)
    : []

  const latestProjectId =
    projectsQuery.status === 'success'
      ? [...projectsQuery.data.items]
          .sort((a, b) =>
            String(b.updated_at ?? b.created_at).localeCompare(
              String(a.updated_at ?? a.created_at),
            ),
          )[0]?.id ?? null
      : null

  const metrics: DashboardMetric[] = stats
    ? [
        {
          label: 'Total projects',
          value: stats.projects_total,
          detail: `${stats.projects_created_last7_days} started this week`,
          icon: 'projects',
        },
        {
          label: 'Completed generations',
          value: stats.generation_runs_completed,
          detail:
            stats.projects_total > 0
              ? `${Math.min(100, Math.round((stats.generation_runs_completed / stats.projects_total) * 100))}% of projects`
              : 'No projects yet',
          icon: 'code',
        },
        {
          label: 'Active agent tasks',
          value: stats.analyses_active,
          detail:
            stats.qa_checks_failed > 0
              ? `${stats.qa_checks_failed} check${stats.qa_checks_failed === 1 ? '' : 's'} need attention`
              : stats.analyses_active > 0
                ? 'Running now'
                : 'All clear',
          icon: 'analyses',
        },
        {
          label: 'QA success rate',
          value: `${stats.qa_pass_rate}%`,
          detail:
            stats.qa_runs_completed > 0
              ? `${stats.qa_checks_passed} checks passed`
              : 'No QA runs yet',
          icon: 'qa',
        },
      ]
    : []

  const recentEvents: ApiRecentEvent[] = stats?.recent_events ?? []

  return (
    <div className="mx-auto max-w-screen-2xl space-y-6">
      {/* Mission-control hero — follows the reference design layout. */}
      <section className="relative overflow-hidden rounded-card border border-border bg-sidebar p-5 shadow-card sm:p-7">
        <div className="relative z-10 max-w-2xl">
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.16em] text-primary">
            <Zap aria-hidden="true" size={13} />
            MISSION CONTROL
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Welcome to PixelPilot AI
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
            Turn any website reference into an editable Figma design and a
            full-stack application.
          </p>
          <Link
            to="/projects/new"
            className="mt-5 inline-flex min-h-10 items-center justify-center gap-2 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-hover dark:text-[#192233]"
          >
            <Plus aria-hidden="true" size={17} />
            New Project
            <ArrowRight aria-hidden="true" size={15} />
          </Link>
        </div>
        {/* Paper-plane orbit illustration from the reference design. */}
        <svg
          aria-hidden="true"
          viewBox="0 0 320 200"
          className="pointer-events-none absolute -right-6 top-1/2 hidden h-56 w-72 -translate-y-1/2 opacity-90 sm:block"
        >
          <ellipse
            cx="160"
            cy="100"
            rx="140"
            ry="62"
            fill="none"
            stroke="currentColor"
            className="text-border"
            strokeWidth="1.5"
            strokeDasharray="6 7"
          />
          <ellipse
            cx="160"
            cy="100"
            rx="100"
            ry="42"
            fill="none"
            stroke="currentColor"
            className="text-border"
            strokeWidth="1.5"
            transform="rotate(-18 160 100)"
          />
          <circle cx="52" cy="76" r="3" className="fill-primary" />
          <circle cx="268" cy="128" r="3" className="fill-[#a78bfa]" />
          <circle cx="236" cy="52" r="2.5" className="fill-[#22d3ee]" />
          <g transform="rotate(-32 176 96)">
            <path
              d="M148 104 L212 84 L170 118 L164 104 Z"
              className="fill-primary"
              opacity="0.9"
            />
            <path
              d="M148 104 L170 118 L160 128 Z"
              className="fill-[#22d3ee]"
            />
          </g>
        </svg>
      </section>

      {projectsQuery.status === 'loading' && (
        <p role="status" className="rounded-control border border-border bg-surface px-4 py-3 text-sm text-muted">
          Loading projects...
        </p>
      )}
      {projectsQuery.status === 'error' && (
        <ApiErrorNotice
          error={projectsQuery.error}
          title="Projects could not be loaded"
          onRetry={projectsQuery.retry}
        />
      )}
      {projectsQuery.status === 'success' && (
        <>
          <section aria-label="Workspace metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {(stats ? metrics : []).map((metric) => (
              <MetricCard key={metric.label} metric={metric} />
            ))}
            {!stats && (
              <p className="sm:col-span-2 xl:col-span-4 rounded-control border border-border bg-surface px-4 py-3 text-sm text-muted">
                Loading workflow metrics...
              </p>
            )}
          </section>

          <section className="grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,1fr)]">
            <GenerationOverview
              created={stats?.projects_created_daily ?? []}
              completed={stats?.generations_completed_daily ?? []}
            />

            <div className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-foreground">Agent activity</h2>
                <p className="mt-1 text-xs text-muted">Latest updates from your pipeline</p>
              </div>
              {recentEvents.length > 0 ? (
                <ul className="space-y-2">
                  {recentEvents.map((event) => (
                    <li
                      key={`${event.stage}-${event.at}-${event.project_id}`}
                      className="rounded-control bg-canvas px-3 py-2.5"
                    >
                      <p className="text-xs font-semibold text-foreground">
                        {STAGE_LABELS[event.stage] ?? event.stage}
                        {event.status === 'running' || event.status === 'queued'
                          ? ' in progress'
                          : event.status === 'completed'
                            ? ' completed'
                            : event.status === 'failed'
                              ? ' failed'
                              : ''}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {event.project_name} · {event.message}
                        <span className="ml-2 opacity-70">{formatEventTime(event.at)}</span>
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-control bg-canvas px-4 py-6 text-center text-sm text-muted">
                  No pipeline activity yet — run a stage to see updates here.
                </p>
              )}
              {latestProjectId && (
                <Link
                  to={`/projects/${encodeURIComponent(latestProjectId)}/activity`}
                  className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
                >
                  View activity log
                  <ArrowRight aria-hidden="true" size={15} />
                </Link>
              )}
            </div>
          </section>

          <section className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">Recent projects</h2>
                <p className="mt-1 text-xs text-muted">Pick up where you left off.</p>
              </div>
              <span className="shrink-0 rounded-full bg-primary-subtle px-2.5 py-1 text-xs font-medium text-foreground">
                {projectsQuery.data.total} {projectsQuery.data.total === 1 ? 'project' : 'projects'}
              </span>
            </div>
            <RecentProjects
              projects={projects}
              page={projectsQuery.data.page}
              pages={projectsQuery.data.pages}
              total={projectsQuery.data.total}
              onPageChange={setPage}
              onDelete={async (projectId) => {
                await deleteProject(projectId)
                projectsQuery.retry()
              }}
            />
          </section>
        </>
      )}

      <Link
        to="/projects/new"
        className="group inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
      >
        Start another project
        <ArrowRight aria-hidden="true" size={16} className="transition-transform group-hover:translate-x-0.5" />
      </Link>
    </div>
  )
}
