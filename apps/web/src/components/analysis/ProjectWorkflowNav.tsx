import {
  Code2,
  FolderKanban,
  Figma,
  Palette,
  Search,
  ShieldCheck,
  Monitor,
  Activity ,
  PackageCheck,
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

interface ProjectWorkflowNavProps {
  projectId: string
}

export function ProjectWorkflowNav({ projectId }: ProjectWorkflowNavProps) {
  const { pathname } = useLocation()
  const projectPath = `/projects/${encodeURIComponent(projectId)}`
  const activeStage = pathname === projectPath
    ? 'project'
    : pathname.endsWith('/analysis')
      ? 'analysis'
      : pathname.endsWith('/design-system')
        ? 'design-system'
        : pathname.endsWith('/figma')
          ? 'figma'
          : pathname.endsWith('/qa')
            ? 'qa'
            : pathname.endsWith('/preview')
              ? 'preview'
              : pathname.endsWith('/activity')
                ? 'activity'
                : pathname.endsWith('/export')
                  ? 'export'
                  : pathname.endsWith('/code')
              ? 'code'
              : 'code'

  const links = [
    { id: 'project', label: 'Project', to: projectPath, icon: FolderKanban },
    { id: 'analysis', label: 'Website Analysis', to: `${projectPath}/analysis`, icon: Search },
    { id: 'design-system', label: 'Design System', to: `${projectPath}/design-system`, icon: Palette },
    { id: 'figma', label: 'Figma Generation', to: `${projectPath}/figma`, icon: Figma },
    { id: 'code', label: 'Code Generation', to: `${projectPath}/code`, icon: Code2 },
    { id: 'qa', label: 'Validation & QA', to: `${projectPath}/qa`, icon: ShieldCheck },
    { id: 'preview', label: 'Live Preview', to: `${projectPath}/preview`, icon: Monitor },
    { id: 'activity', label: 'Agent Activity', to: `${projectPath}/activity`, icon: Activity },
    { id: 'export', label: 'Export & Delivery', to: `${projectPath}/export`, icon: PackageCheck },
  ]

  return (
    <nav aria-label="Project workflow" className="rounded-card border border-border bg-surface p-2 shadow-card">
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {links.map(({ id, label, to, icon: Icon }) => {
          const isActive = activeStage === id

          return (
            <li key={id} className="min-w-0">
              <Link
                to={to}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-11 items-center gap-2 rounded-control px-2.5 py-2 text-xs font-medium transition-colors sm:px-3 sm:text-sm ${
                  isActive
                    ? 'bg-primary-subtle text-foreground'
                    : 'text-muted hover:bg-canvas hover:text-foreground'
                }`}
              >
                <span className={`grid size-7 shrink-0 place-items-center rounded-full ${
                  isActive ? 'bg-primary text-white dark:text-[#192233]' : 'bg-canvas'
                }`}>
                  <Icon aria-hidden="true" size={15} />
                </span>
                <span className="min-w-0 break-words">{label}</span>
              </Link>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
