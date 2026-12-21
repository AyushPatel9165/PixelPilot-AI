import { CalendarDays, FileImage, Globe2 } from 'lucide-react'
import type { ProjectWorkspace } from '../../types/project'

function formatCreatedDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable'
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function formatDevice(device: string) {
  return device.charAt(0).toUpperCase() + device.slice(1)
}

function formatFileSize(size: number) {
  if (size < 1024 * 1024) {
    return `${Math.max(1, Math.round(size / 1024))} KB`
  }
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

export function ProjectSummaryCard({ project }: { project: ProjectWorkspace }) {
  return (
    <section
      aria-labelledby="project-overview-heading"
      className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.12em] text-primary">PROJECT OVERVIEW</p>
          <h2 id="project-overview-heading" className="mt-2 break-words text-xl font-bold tracking-tight text-foreground">
            {project.name}
          </h2>
        </div>
        <span className="inline-flex w-fit shrink-0 items-center rounded-full border border-border bg-canvas px-2.5 py-1 text-xs font-medium text-foreground">
          {project.status === 'draft' ? 'Draft project' : project.status}
        </span>
      </div>

      {project.description && (
        <p className="mt-3 max-w-3xl whitespace-pre-wrap break-words text-sm leading-6 text-muted">
          {project.description}
        </p>
      )}

      <dl className="mt-5 grid gap-4 border-t border-border pt-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="min-w-0">
          <dt className="flex items-center gap-2 text-xs font-medium text-muted">
            <CalendarDays aria-hidden="true" size={14} />
            Created
          </dt>
          <dd className="mt-1 break-words text-sm text-foreground">{formatCreatedDate(project.createdAt)}</dd>
        </div>

        <div className="min-w-0">
          <dt className="flex items-center gap-2 text-xs font-medium text-muted">
            <CalendarDays aria-hidden="true" size={14} />
            Updated
          </dt>
          <dd className="mt-1 break-words text-sm text-foreground">{formatCreatedDate(project.updatedAt)}</dd>
        </div>

        <div className="min-w-0">
          <dt className="flex items-center gap-2 text-xs font-medium text-muted">
            <Globe2 aria-hidden="true" size={14} />
            Website URL
          </dt>
          <dd className="mt-1 break-all text-sm text-foreground">
            {project.websiteUrl || 'Not provided'}
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="flex items-center gap-2 text-xs font-medium text-muted">
            <FileImage aria-hidden="true" size={14} />
            Reference screenshots
          </dt>
          <dd className="mt-1 text-sm text-foreground">
            {project.screenshots.length === 0 ? (
              'None uploaded'
            ) : (
              <ul className="space-y-1">
                {project.screenshots.map((screenshot, index) => (
                  <li
                    key={`${screenshot.name}-${index}`}
                    className="break-all"
                    title={`${screenshot.type || 'Unknown format'} · ${formatFileSize(screenshot.size)}`}
                  >
                    {screenshot.name}
                    <span className="ml-1 text-xs text-muted">
                      ({screenshot.type || 'unknown'} · {formatFileSize(screenshot.size)})
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </div>

        <div>
          <dt className="text-xs font-medium text-muted">Target devices</dt>
          <dd className="mt-2 flex flex-wrap gap-1.5">
            {project.targetDevices.map((device) => (
              <span key={device} className="rounded-full bg-primary-subtle px-2.5 py-1 text-xs font-medium text-foreground">
                {formatDevice(device)}
              </span>
            ))}
          </dd>
        </div>

        <div>
          <dt className="text-xs font-medium text-muted">Theme preference</dt>
          <dd className="mt-1 text-sm capitalize text-foreground">{project.themePreference}</dd>
        </div>

        <div>
          <dt className="text-xs font-medium text-muted">Design fidelity</dt>
          <dd className="mt-1 text-sm text-foreground">
            {project.designFidelity === 'close-reference' ? 'Close reference' : 'Inspired by reference'}
          </dd>
        </div>
      </dl>

      {project.screenshots.length > 0 && (
        <p className="mt-4 border-t border-border pt-3 text-xs leading-5 text-muted">
          Screenshot metadata is saved in the project database. Image files and previews are not persisted.
        </p>
      )}
    </section>
  )
}
