import { useEffect, useState } from 'react'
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
  Home,
} from 'lucide-react'
import { apiRequest } from '../../api/client'
import { listProjects } from '../../api/projects'

interface SidebarProps {
  mobile?: boolean
  onNavigate?: () => void
}

function isStagePathActive(pathname: string, to: string) {
  const stage = to.slice(to.lastIndexOf('/') + 1)
  return pathname.endsWith(`/${stage}`)
}

const PIPELINE_LINKS = [
  { label: 'Website Analysis', stage: 'analysis', icon: Search },
  { label: 'Design System', stage: 'design-system', icon: Palette },
  { label: 'Figma Generation', stage: 'figma', icon: Figma },
  { label: 'Code Generation', stage: 'code', icon: Code2 },
  { label: 'Validation & QA', stage: 'qa', icon: ShieldCheck },
  { label: 'Live Preview', stage: 'preview', icon: Monitor },
]

const OPERATIONS_LINKS = [
  { label: 'Agent Activity', stage: 'activity', icon: Activity },
  { label: 'Export & Delivery', stage: 'export', icon: PackageCheck },
]

export function Sidebar({ mobile = false, onNavigate }: SidebarProps) {
  const { pathname } = useLocation()
  const { projectId } = useParams()
  const [latestProjectId, setLatestProjectId] = useState<string | null>(null)
  const [agentOnline, setAgentOnline] = useState<boolean | null>(null)

  // Stage links follow the reference design and are always visible; without a
  // project in the URL they target the most recently updated project (or the
  // create screen when the workspace is empty).
  useEffect(() => {
    if (projectId) return
    const controller = new AbortController()
    void listProjects(1, 20, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return
        const items = [...data.items].sort((a, b) =>
          String(b.updated_at ?? b.created_at).localeCompare(
            String(a.updated_at ?? a.created_at),
          ),
        )
        setLatestProjectId(items[0]?.id ?? null)
      })
      .catch(() => {
        /* sidebar still works without the prefetch */
      })
    return () => controller.abort()
  }, [projectId])

  // Agent badge reflects real API health instead of a hardcoded claim.
  useEffect(() => {
    const controller = new AbortController()
    const check = () => {
      // Probe a lightweight API path that exists behind the /api proxy —
      // the bare /health route is not forwarded by the dev server.
      void apiRequest<{ items: unknown[] }>('/api/v1/projects?page=1&page_size=1', {
        signal: controller.signal,
      })
        .then(() => setAgentOnline(true))
        .catch(() => {
          if (!controller.signal.aborted) setAgentOnline(false)
        })
    }
    check()
    const timer = window.setInterval(check, 30_000)
    return () => {
      controller.abort()
      window.clearInterval(timer)
    }
  }, [])

  const stageBase = projectId
    ? `/projects/${encodeURIComponent(projectId)}`
    : latestProjectId
      ? `/projects/${encodeURIComponent(latestProjectId)}`
      : null

  const renderStageLink = ({
    label,
    stage,
    icon: Icon,
  }: {
    label: string
    stage: string
    icon: typeof Search
  }) => {
    const to = stageBase ? `${stageBase}/${stage}` : '/projects/new'
    const isActive = stageBase !== null && isStagePathActive(pathname, to)
    return (
      <Link
        key={stage}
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
  }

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
      <nav aria-label="Workspace" className="space-y-1">
        <NavLink
          to="/"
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
          <Home aria-hidden="true" size={16} />
          <span className="ml-2">Home</span>
        </NavLink>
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
        <NavLink
          to="/projects/new"
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex min-h-9 items-center rounded-control px-3 text-sm font-medium transition-colors ${
              isActive
                ? 'bg-primary-subtle text-foreground'
                : 'text-muted hover:bg-surface hover:text-foreground'
            }`
          }
        >
          <FolderPlus aria-hidden="true" size={16} />
          <span className="ml-2">New Project</span>
        </NavLink>
        <NavLink
          to="/agent"
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex min-h-9 items-center rounded-control px-3 text-sm font-medium transition-colors ${
              isActive
                ? 'bg-primary-subtle text-foreground'
                : 'text-muted hover:bg-surface hover:text-foreground'
            }`
          }
        >
          <Sparkles aria-hidden="true" size={16} />
          <span className="ml-2">AI Agent</span>
        </NavLink>
      </nav>

      <p className="mb-2 mt-6 px-2 text-[10px] font-semibold tracking-[0.12em] text-muted">
        GENERATION PIPELINE
      </p>
      <nav aria-label="Generation pipeline" className="space-y-1">
        {PIPELINE_LINKS.map(renderStageLink)}
      </nav>

      <p className="mb-2 mt-6 px-2 text-[10px] font-semibold tracking-[0.12em] text-muted">
        OPERATIONS
      </p>
      <nav aria-label="Operations" className="space-y-1">
        {OPERATIONS_LINKS.map(renderStageLink)}
      </nav>

      <div className="mt-6 px-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-control px-2 py-1 text-[11px] font-semibold ${
            agentOnline === false
              ? 'bg-red-500/15 text-red-600 dark:text-red-400'
              : 'bg-success/15 text-success'
          }`}
        >
          <span
            aria-hidden="true"
            className={`size-1.5 rounded-full ${
              agentOnline === false ? 'bg-red-500' : 'bg-success'
            }`}
          />
          {agentOnline === false ? 'Agent offline' : 'Agent online'}
        </span>
      </div>

      <div className="mt-auto pt-6">
        <p className="px-2 text-sm font-semibold text-foreground">Local workspace</p>
        <p className="px-2 text-xs text-muted">Personal workspace</p>
        <div className="mt-3 rounded-control border border-border bg-surface px-3 py-3">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground">
            <Activity aria-hidden="true" size={14} className="text-success" />
            Local API workspace
          </div>
          <p className="mt-1 text-xs text-muted">Projects are loaded from the local database.</p>
        </div>
      </div>
    </aside>
  )
}
