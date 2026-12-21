import { ArrowLeft, CircleDashed } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'

interface WorkflowPlaceholderPageProps {
  stage: string
}

export function WorkflowPlaceholderPage({ stage }: WorkflowPlaceholderPageProps) {
  const { projectId } = useParams()

  return (
    <section className="mx-auto max-w-3xl rounded-card border border-border bg-surface p-5 shadow-card sm:p-7">
      <p className="text-xs font-semibold tracking-[0.14em] text-primary">
        PIXELPILOT WORKFLOW
      </p>
      <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground">{stage}</h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        This workflow stage is planned but is not implemented in this phase.
        No analysis, design generation, or code generation is running.
      </p>
      {projectId && (
        <p className="mt-4 rounded-control bg-canvas px-3 py-2 text-xs text-muted">
          Project ID: <span className="break-all font-medium text-foreground">{projectId}</span>
        </p>
      )}
      <div className="mt-6 flex items-center gap-2 text-sm text-muted">
        <CircleDashed aria-hidden="true" size={17} />
        Coming in a later implementation phase
      </div>
      <div className="mt-7 flex flex-wrap gap-4">
        {projectId && (
          <Link
            to={`/projects/${encodeURIComponent(projectId)}`}
            className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
          >
            <ArrowLeft aria-hidden="true" size={16} />
            Back to project
          </Link>
        )}
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft aria-hidden="true" size={16} />
          Back to dashboard
        </Link>
      </div>
    </section>
  )
}
