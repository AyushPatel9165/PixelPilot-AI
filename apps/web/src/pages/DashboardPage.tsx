import { useEffect, useState } from 'react'
import { ArrowRight, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ApiErrorNotice } from '../components/ui/ApiErrorNotice'
import { MetricCard } from '../components/dashboard/MetricCard'
import { RecentProjects } from '../components/dashboard/RecentProjects'
import { useProjects } from '../hooks/useProjects'
import { getDashboardStats, type ApiDashboardStats } from '../api/stats'
import type { DashboardMetric } from '../data/dashboard'
import { toProjectWorkspace } from '../utils/projectApiAdapter'

const PROJECTS_PER_PAGE = 8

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

  const metrics: DashboardMetric[] = projectsQuery.status === 'success'
    ? [
        {
          label: 'Total projects',
          value: projectsQuery.data.total,
          detail: 'Saved in the local database',
          icon: 'projects',
        },
        {
          label: 'Website references',
          value: projectsQuery.data.items.filter((project) => project.source_type === 'website_url').length,
          detail: `On page ${page}`,
          icon: 'websites',
        },
        {
          label: 'Screenshot references',
          value: projectsQuery.data.items.reduce((count, project) => count + project.screenshots.length, 0),
          detail: 'Metadata records on this page',
          icon: 'screenshots',
        },
        {
          label: 'Device selections',
          value: projectsQuery.data.items.reduce((count, project) => count + project.target_devices.length, 0),
          detail: 'Selections on this page',
          icon: 'devices',
        },
      ]
    : []

  const workflowMetrics: DashboardMetric[] = stats
    ? [
        {
          label: 'Analyses completed',
          value: stats.analyses_completed,
          detail:
            stats.analyses_active > 0
              ? `${stats.analyses_active} running now`
              : 'No runs in flight',
          icon: 'analyses',
        },
        {
          label: 'Design manifests',
          value: stats.manifests_total,
          detail: 'Versioned from completed analyses',
          icon: 'manifests',
        },
        {
          label: 'Files generated',
          value: stats.files_generated,
          detail: `${stats.generation_runs_completed} completed run${stats.generation_runs_completed === 1 ? '' : 's'}`,
          icon: 'code',
        },
        {
          label: 'QA pass rate',
          value: `${stats.qa_pass_rate}%`,
          detail:
            stats.qa_runs_completed > 0
              ? `${stats.qa_checks_passed} passed · ${stats.qa_checks_failed} failed checks`
              : 'No QA runs yet',
          icon: 'qa',
        },
      ]
    : []

  return (
    <div className="mx-auto max-w-screen-2xl space-y-6">
      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-primary">
            WORKSPACE / OVERVIEW
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Welcome to PixelPilot AI
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Keep your website analysis, design work, and code generation moving
            forward from one workspace.
          </p>
        </div>
        <Link
          to="/projects/new"
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-hover dark:text-[#192233]"
        >
          <Plus aria-hidden="true" size={17} />
          Create new project
        </Link>
      </section>

      <p className="rounded-control border border-border bg-surface px-4 py-3 text-xs leading-5 text-muted">
        Projects and timestamps below come from the local API database. Screenshot images are not stored;
        only their metadata is persisted.
      </p>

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
          <section aria-label="Project overview" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {metrics.map((metric) => (
              <MetricCard key={metric.label} metric={metric} />
            ))}
          </section>

          {workflowMetrics.length > 0 && (
            <section aria-label="Workflow metrics" className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">
                  Workflow metrics
                </h2>
                <span className="text-[11px] text-muted">
                  From the local API database
                </span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {workflowMetrics.map((metric) => (
                  <MetricCard key={metric.label} metric={metric} />
                ))}
              </div>
            </section>
          )}

          <section className="grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,1fr)]">
            <div className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-foreground">Recent projects</h2>
                  <p className="mt-1 text-xs text-muted">Continue where you left off.</p>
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
              />
            </div>

            <div className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-foreground">Workflow activity</h2>
                <p className="mt-1 text-xs text-muted">Project activity is not tracked by the current API.</p>
              </div>
              <p className="rounded-control bg-canvas px-4 py-6 text-center text-sm text-muted">
                Activity history is unavailable in this phase.
              </p>
            </div>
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
