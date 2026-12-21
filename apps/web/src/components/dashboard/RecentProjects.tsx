import { ArrowUpRight, ChevronLeft, ChevronRight, CircleDashed } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { ProjectWorkspace } from '../../types/project'

const statusStyles =
  'bg-primary-subtle text-foreground'

function formatUpdatedAt(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function EmptyProjectsState() {
  return (
    <div className="rounded-control border border-dashed border-border px-4 py-8 text-center">
      <p className="text-sm font-medium text-foreground">No projects yet</p>
      <p className="mt-1 text-xs text-muted">Create a project to see it here.</p>
      <Link
        to="/projects/new"
        className="mt-4 inline-flex rounded-control bg-primary px-3 py-2 text-xs font-semibold text-white dark:text-[#192233]"
      >
        Create project
      </Link>
    </div>
  )
}

interface RecentProjectsProps {
  projects: ProjectWorkspace[]
  page: number
  pages: number
  total: number
  onPageChange: (page: number) => void
}

export function RecentProjects({
  projects,
  page,
  pages,
  total,
  onPageChange,
}: RecentProjectsProps) {
  if (projects.length === 0) {
    return <EmptyProjectsState />
  }

  const pageCount = Math.max(1, pages)
  return (
    <div>
      <ul className="divide-y divide-border">
        {projects.map((project) => {
          const destination = `/projects/${encodeURIComponent(project.id)}/analysis`
          const summary = project.description || project.websiteUrl || (
            project.screenshots.length > 0
              ? `${project.screenshots.length} screenshot metadata record${project.screenshots.length === 1 ? '' : 's'}`
              : 'No description or website URL'
          )

          return (
            <li key={project.id} className="flex min-w-0 items-start justify-between gap-3 py-4 first:pt-1 last:pb-1">
              <div className="min-w-0">
                <Link
                  to={destination}
                  className="block truncate text-sm font-semibold text-foreground hover:text-primary"
                >
                  {project.name}
                </Link>
                <p className="mt-1 truncate text-xs text-muted">{summary}</p>
                <p className="mt-2 text-xs text-muted">
                  Updated <time dateTime={project.updatedAt}>{formatUpdatedAt(project.updatedAt)}</time>
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${statusStyles}`}>
                  <CircleDashed aria-hidden="true" size={13} />
                  {project.status}
                </span>
                <Link
                  to={destination}
                  aria-label={`Open ${project.name} analysis`}
                  className="inline-flex min-h-8 items-center gap-1 rounded-control px-2 text-xs font-medium text-primary hover:bg-primary-subtle"
                >
                  Open
                  <ArrowUpRight aria-hidden="true" size={14} />
                </Link>
              </div>
            </li>
          )
        })}
      </ul>
      {pageCount > 1 && (
        <nav aria-label="Project pages" className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="inline-flex min-h-9 items-center gap-1 rounded-control px-2 text-xs font-medium text-foreground hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ChevronLeft aria-hidden="true" size={15} />
            Previous
          </button>
          <span className="text-center text-xs text-muted">
            Page {page} of {pageCount} <span aria-hidden="true">·</span> {total} projects
          </span>
          <button
            type="button"
            disabled={page >= pageCount}
            onClick={() => onPageChange(page + 1)}
            className="inline-flex min-h-9 items-center gap-1 rounded-control px-2 text-xs font-medium text-foreground hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50"
          >
            Next
            <ChevronRight aria-hidden="true" size={15} />
          </button>
        </nav>
      )}
    </div>
  )
}
