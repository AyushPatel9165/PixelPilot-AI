import { ArrowLeft, CircleAlert } from 'lucide-react'
import { Link, Outlet, useParams } from 'react-router-dom'
import { ProjectWorkflowNav } from '../components/analysis/ProjectWorkflowNav'
import { ApiErrorNotice } from '../components/ui/ApiErrorNotice'
import { useProject } from '../hooks/useProject'

export function ProjectWorkspaceLayout() {
  const { projectId = '' } = useParams()
  const projectQuery = useProject(projectId)

  if (projectQuery.status === 'loading') {
    return (
      <p role="status" className="mx-auto max-w-2xl rounded-card border border-border bg-surface p-5 text-sm text-muted shadow-card sm:p-7">
        Loading project...
      </p>
    )
  }

  if (projectQuery.status === 'invalid' || projectQuery.status === 'not-found') {
    const isInvalid = projectQuery.status === 'invalid'
    return (
      <section className="mx-auto max-w-2xl rounded-card border border-border bg-surface p-5 shadow-card sm:p-7">
        <span className="grid size-10 place-items-center rounded-control bg-primary-subtle text-primary">
          <CircleAlert aria-hidden="true" size={20} />
        </span>
        <p className="mt-5 text-xs font-semibold tracking-[0.12em] text-primary">
          PROJECT WORKSPACE
        </p>
        <h1 className="mt-2 text-xl font-bold tracking-tight text-foreground">
          {isInvalid ? 'Invalid project ID' : 'Project not found'}
        </h1>
        <p className="mt-3 break-words text-sm leading-6 text-muted">
          {isInvalid
            ? 'The project ID is not a valid UUID. Open a project from the dashboard or check the URL.'
            : 'No project with this ID exists in the local database. It may have been deleted.'}
        </p>
        <Link
          to="/dashboard"
          className="mt-6 inline-flex min-h-10 items-center gap-2 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover dark:text-[#192233]"
        >
          <ArrowLeft aria-hidden="true" size={16} />
          Back to dashboard
        </Link>
      </section>
    )
  }

  if (projectQuery.status === 'error') {
    return (
      <div className="mx-auto max-w-2xl">
        <ApiErrorNotice
          error={projectQuery.error}
          title="Project could not be loaded"
          onRetry={projectQuery.retry}
        >
          <p className="mt-1 text-xs leading-5">
            Check that the backend is running, then retry. Your saved project data is unchanged.
          </p>
        </ApiErrorNotice>
        <Link
          to="/dashboard"
          className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-control border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-canvas"
        >
          <ArrowLeft aria-hidden="true" size={16} />
          Back to dashboard
        </Link>
      </div>
    )
  }

  const project = projectQuery.project
  return (
    <div className="mx-auto max-w-screen-2xl space-y-5">
      <ProjectWorkflowNav projectId={project.id} />
      <Outlet context={project} />
    </div>
  )
}
