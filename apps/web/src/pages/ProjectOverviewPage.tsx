import { ArrowRight } from 'lucide-react'
import { Link, useOutletContext } from 'react-router-dom'
import { ProjectSummaryCard } from '../components/analysis/ProjectSummaryCard'
import { PipelineCard } from '../components/pipeline/PipelineCard'
import type { ProjectWorkspace } from '../types/project'

export function ProjectOverviewPage() {
  const project = useOutletContext<ProjectWorkspace>()

  return (
    <div className="space-y-5">
      <header>
        <p className="text-xs font-semibold tracking-[0.12em] text-primary">PROJECT / OVERVIEW</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Project workspace
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Review the details saved for this project before opening its analysis workspace.
        </p>
      </header>

      <ProjectSummaryCard project={project} />

      <PipelineCard />

      <section className="flex flex-col gap-3 rounded-card border border-border bg-primary-subtle p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Continue to Website Analysis</h2>
          <p className="mt-1 text-xs leading-5 text-muted">
            Real website inspection with SSRF-guarded fetches, or run every
            stage at once with the one-click pipeline above.
          </p>
        </div>
        <Link
          to={`/projects/${encodeURIComponent(project.id)}/analysis`}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover dark:text-[#192233]"
        >
          Open analysis workspace
          <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </section>
    </div>
  )
}
