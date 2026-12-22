import { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle,
  ExternalLink,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
  Expand,
} from 'lucide-react'
import { Link, useOutletContext } from 'react-router-dom'
import type { ProjectWorkspace } from '../types/project'

type ViewportId = 'desktop' | 'tablet' | 'mobile' | 'fill'

const VIEWPORTS: { id: ViewportId; label: string; width: number | null; icon: typeof Monitor }[] = [
  { id: 'desktop', label: 'Desktop 1440', width: 1440, icon: Monitor },
  { id: 'tablet', label: 'Tablet 768', width: 768, icon: Tablet },
  { id: 'mobile', label: 'Mobile 390', width: 390, icon: Smartphone },
  { id: 'fill', label: 'Fill', width: null, icon: Expand },
]

export function ProjectPreviewPage() {
  const project = useOutletContext<ProjectWorkspace>()
  const [ready, setReady] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [viewport, setViewport] = useState<ViewportId>('desktop')
  const [reloadKey, setReloadKey] = useState(0)

  const checkPreview = useCallback(async () => {
    // The preview endpoint returns HTML on success — a JSON body parse
    // would always fail, so probe the status code directly.
    try {
      const response = await fetch(
        `/api/v1/projects/${encodeURIComponent(project.id)}/preview/`,
      )
      if (response.ok) {
        setReady(true)
        setError(null)
        return
      }
      if (response.status === 409) {
        setReady(false)
        setError(null)
        return
      }
      const payload = (await response.json().catch(() => undefined)) as
        | { detail?: string }
        | undefined
      setError(
        payload?.detail ??
          `Preview check failed (HTTP ${response.status}). Retry, or run Validation & QA first.`,
      )
    } catch {
      setError(
        'Could not reach the PixelPilot API. Check that the backend is running, then retry.',
      )
    }
  }, [project.id])

  useEffect(() => {
    void checkPreview()
  }, [checkPreview])

  const previewUrl = `/api/v1/projects/${encodeURIComponent(project.id)}/preview/?v=${reloadKey}`
  const active = VIEWPORTS.find((item) => item.id === viewport) ?? VIEWPORTS[0]

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.12em] text-primary">
            GENERATION PIPELINE
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Live Preview
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          Test the generated app at different breakpoints.
        </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => setReloadKey((value) => value + 1)}
            disabled={ready !== true}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-control border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground hover:bg-canvas disabled:opacity-50"
            aria-label="Reload preview"
          >
            <RefreshCw aria-hidden="true" size={15} />
            Reload
          </button>
          <a
            href={previewUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50 dark:text-[#192233]"
          >
            <ExternalLink aria-hidden="true" size={15} />
            Open in new tab
          </a>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-control border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
        >
          <AlertCircle aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {ready === null && !error ? (
        <p
          aria-busy="true"
          className="flex items-center gap-2 rounded-card border border-border bg-surface px-4 py-4 text-sm text-muted shadow-card"
        >
          <RefreshCw aria-hidden="true" size={15} className="animate-spin" />
          Checking preview build…
        </p>
      ) : ready === false ? (
        <section className="rounded-card border border-dashed border-border bg-surface px-6 py-10 text-center shadow-card">
          <span className="mx-auto grid size-12 place-items-center rounded-control bg-primary-subtle text-primary">
            <Monitor aria-hidden="true" size={22} />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-foreground">
            No build available yet
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted">
            Live Preview serves the production build of the generated app.
            Run Validation &amp; QA — its build check produces the artifacts.
          </p>
          <Link
            to={`/projects/${project.id}/qa`}
            className="mt-5 inline-flex min-h-10 items-center justify-center rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover dark:text-[#192233]"
          >
            Open Validation &amp; QA
          </Link>
        </section>
      ) : ready ? (
        <>
          <div
            role="toolbar"
            aria-label="Preview viewport"
            className="flex flex-wrap items-center gap-2 rounded-card border border-border bg-surface p-2 shadow-card"
          >
            {VIEWPORTS.map((item) => {
              const Icon = item.icon
              const selected = item.id === viewport
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setViewport(item.id)}
                  aria-pressed={selected}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-control px-3 py-1.5 text-xs font-semibold transition-colors ${
                    selected
                      ? 'bg-primary text-white dark:text-[#192233]'
                      : 'text-muted hover:bg-canvas hover:text-foreground'
                  }`}
                >
                  <Icon aria-hidden="true" size={14} />
                  {item.label}
                </button>
              )
            })}
            <span className="ml-auto px-2 text-[11px] tabular-nums text-muted">
              {active.width ? `${active.width}px wide` : 'full width'}
            </span>
          </div>

          <div className="overflow-auto rounded-card border border-border bg-canvas p-2 shadow-card">
            <div
              className={`mx-auto min-h-[60vh] overflow-hidden rounded-control border border-border bg-white shadow-card transition-[width] duration-200 ${
                active.width ? '' : 'w-full'
              }`}
              style={active.width ? { width: `${active.width}px`, maxWidth: '100%' } : undefined}
            >
              <iframe
                key={reloadKey}
                src={previewUrl}
                title="Generated application live preview"
                className="h-[60vh] w-full border-0"
              />
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}
