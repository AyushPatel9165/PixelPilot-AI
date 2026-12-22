import { useState } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, CircleDashed, Trash2 } from 'lucide-react'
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
  onDelete: (projectId: string) => Promise<void>
}

export function RecentProjects({
  projects,
  page,
  pages,
  total,
  onPageChange,
  onDelete,
}: RecentProjectsProps) {
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  if (projects.length === 0) {
    return <EmptyProjectsState />
  }

  async function handleDelete(projectId: string) {
    setBusyId(projectId)
    setDeleteError(null)
    try {
      await onDelete(projectId)
      setConfirmId(null)
    } catch (error) {
      setDeleteError(
        error instanceof Error && error.message
          ? error.message
          : 'The project could not be deleted. Please retry.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const pageCount = Math.max(1, pages)
  return (
    <div>
      {deleteError && (
        <p
          role="alert"
          className="mb-3 rounded-control border border-red-300 bg-red-50 px-3 py-2 text-xs leading-5 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
        >
          {deleteError}
        </p>
      )}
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
                {confirmId === project.id ? (
                  <span className="flex items-center gap-1.5 text-[11px]">
                    <span className="text-muted">Delete?</span>
                    <button
                      type="button"
                      disabled={busyId === project.id}
                      onClick={() => void handleDelete(project.id)}
                      className="inline-flex min-h-7 items-center rounded-control bg-red-600 px-2 font-semibold text-white hover:bg-red-700 disabled:opacity-60 dark:text-white"
                    >
                      {busyId === project.id ? 'Deleting…' : 'Yes, delete'}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === project.id}
                      onClick={() => setConfirmId(null)}
                      className="inline-flex min-h-7 items-center rounded-control border border-border px-2 font-medium text-muted hover:bg-canvas disabled:opacity-60"
                    >
                      Cancel
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    aria-label={`Delete ${project.name}`}
                    onClick={() => {
                      setDeleteError(null)
                      setConfirmId(project.id)
                    }}
                    className="inline-flex min-h-8 items-center gap-1 rounded-control px-2 text-xs font-medium text-muted hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40 dark:hover:text-red-300"
                  >
                    <Trash2 aria-hidden="true" size={13} />
                    Delete
                  </button>
                )}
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
