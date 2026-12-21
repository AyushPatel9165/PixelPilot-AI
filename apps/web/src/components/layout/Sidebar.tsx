import { Link, NavLink, useLocation, useParams } from 'react-router-dom'
import {
  Activity,
  Code2,
  Figma,
  FolderPlus,
  LayoutDashboard,
  Palette,
  Search,
  ShieldCheck,
  Sparkles,
  Monitor,
  PackageCheck,
} from 'lucide-react'

interface SidebarProps {
  mobile?: boolean
  onNavigate?: () => void
}

function isWorkflowPathActive(pathname: string, route: string) {
  if (route === '/projects/new') {
    return pathname === route
  }

  const stage = route.slice(route.lastIndexOf('/') + 1)
  return pathname.endsWith(`/${stage}`)
}

export function Sidebar({ mobile = false, onNavigate }: SidebarProps) {
  const { pathname } = useLocation()
  const { projectId } = useParams()
  const workflowLinks = [
    { label: 'New project', to: '/projects/new', icon: FolderPlus },
    ...(projectId
      ? [
          { label: 'Website analysis', to: `/projects/${encodeURIComponent(projectId)}/analysis`, icon: Search },
          { label: 'Design system', to: `/projects/${encodeURIComponent(projectId)}/design-system`, icon: Palette },
          { label: 'Figma generation', to: `/projects/${encodeURIComponent(projectId)}/figma`, icon: Figma },
          { label: 'Code generation', to: `/projects/${encodeURIComponent(projectId)}/code`, icon: Code2 },
          { label: 'Validation & QA', to: `/projects/${encodeURIComponent(projectId)}/qa`, icon: ShieldCheck },
          { label: 'Live preview', to: `/projects/${encodeURIComponent(projectId)}/preview`, icon: Monitor },
          { label: 'Agent activity', to: `/projects/${encodeURIComponent(projectId)}/activity`, icon: Activity },
          { label: 'Export & delivery', to: `/projects/${encodeURIComponent(projectId)}/export`, icon: PackageCheck },
        ]
      : []),
  ]

  return (
    <aside
      className={`flex flex-col bg-sidebar p-4 ${
        mobile ? 'w-full' : 'min-h-screen w-56 shrink-0 border-r border-border'
      }`}
    >
      <NavLink
        to="/"
        onClick={onNavigate}
        className="mb-8 flex items-center gap-3 rounded-control px-2 py-2 text-foreground"
      >
        <span className="grid size-9 place-items-center rounded-control bg-primary text-white dark:text-[#192233]">
          <Sparkles aria-hidden="true" size={18} />
        </span>
        <span className="font-semibold tracking-tight">PixelPilot AI</span>
      </NavLink>

      <p className="mb-2 px-2 text-[10px] font-semibold tracking-[0.12em] text-muted">
        WORKSPACE
      </p>
      <NavLink
        to="/dashboard"
        end
        onClick={onNavigate}
        className={({ isActive }) =>
          `flex min-h-9 items-center rounded-control px-3 text-sm font-medium transition-colors ${
            isActive
              ? 'bg-primary-subtle text-foreground'
              : 'text-muted hover:bg-surface hover:text-foreground'
          }`
        }
      >
        <LayoutDashboard aria-hidden="true" size={16} />
        <span className="ml-2">Dashboard</span>
      </NavLink>

      <p className="mb-2 mt-6 px-2 text-[10px] font-semibold tracking-[0.12em] text-muted">
        PROJECT WORKFLOW
      </p>
      <nav aria-label="Project workflow" className="space-y-1">
        {workflowLinks.map(({ label, to, icon: Icon }) => {
          const isActive = isWorkflowPathActive(pathname, to)
          return (
            <Link
              key={to}
              to={to}
              onClick={onNavigate}
              aria-current={isActive ? 'page' : undefined}
              className={`flex min-h-9 items-center rounded-control px-3 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-primary-subtle text-foreground'
                  : 'text-muted hover:bg-surface hover:text-foreground'
              }`}
            >
              <Icon aria-hidden="true" size={16} />
              <span className="ml-2">{label}</span>
            </Link>
          )
        })}
      </nav>
      {!projectId && (
        <p className="mt-2 px-3 text-xs leading-5 text-muted">
          Open a project to access its workflow pages.
        </p>
      )}

      <div className="mt-auto rounded-control border border-border bg-surface px-3 py-3">
        <div className="flex items-center gap-2 text-xs font-medium text-foreground">
          <Activity aria-hidden="true" size={14} className="text-success" />
          Local API workspace
        </div>
        <p className="mt-1 text-xs text-muted">Projects are loaded from the local database.</p>
      </div>
    </aside>
  )
}
