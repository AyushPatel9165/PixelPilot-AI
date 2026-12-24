import { ExternalLink, Layers, PackageCheck, RefreshCw } from 'lucide-react'
import type { ApiFigmaPayload } from '../../api/figma'

interface FigmaPayloadPanelsProps {
  payload: ApiFigmaPayload | null
  loading: boolean
  error: string | null
  figmaFileUrl: string | null
  onRetry: () => void
}

function viewportLabel(width: number): string {
  if (width >= 1200) return 'Desktop'
  if (width >= 600) return 'Tablet'
  return 'Mobile'
}

/**
 * Planned responsive frames and editable token preview backed by the real
 * manifest payload endpoint — distinct from created Figma nodes.
 */
export function FigmaPayloadPanels({
  payload,
  loading,
  error,
  figmaFileUrl,
  onRetry,
}: FigmaPayloadPanelsProps) {
  if (loading) {
    return (
      <p
        aria-busy="true"
        className="flex items-center gap-2 rounded-card border border-border bg-surface px-4 py-3 text-sm text-muted shadow-card"
      >
        <RefreshCw aria-hidden="true" size={14} className="animate-spin" />
        Loading manifest payload…
      </p>
    )
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
      >
        <p className="break-words">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-control border border-red-300 px-2.5 py-1 font-semibold hover:bg-red-100 dark:border-red-900 dark:hover:bg-red-950"
        >
          <RefreshCw aria-hidden="true" size={12} />
          Retry
        </button>
      </div>
    )
  }

  if (!payload) {
    return (
      <section className="rounded-card border border-dashed border-border bg-surface px-5 py-6 text-center shadow-card">
        <p className="text-sm font-semibold text-foreground">No design manifest payload yet</p>
        <p className="mx-auto mt-1 max-w-xl text-xs leading-5 text-muted">
          Complete Website Analysis and generate the Design System for this project first. The payload endpoint will then serve planned Desktop (1440px), Tablet (768px), and Mobile (390px) frames.
        </p>
      </section>
    )
  }

  const sectionCount = payload.frames.reduce((count, frame) => count + frame.sections.length, 0)

  return (
    <section className="grid gap-4 xl:grid-cols-2">
      <div className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Layers aria-hidden="true" size={16} className="text-primary" />
              Planned responsive frames
            </h3>
            <p className="mt-1 text-xs text-muted">
              {payload.frames.length} planned frame{payload.frames.length === 1 ? '' : 's'} ·{' '}
              {sectionCount} sections from manifest v{payload.manifest_version} (not yet created in Figma until plugin runs)
            </p>
          </div>
          {figmaFileUrl && (
            <a
              href={figmaFileUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-border bg-canvas px-3 text-xs font-semibold text-foreground hover:bg-surface"
            >
              Open destination file
              <ExternalLink aria-hidden="true" size={13} />
            </a>
          )}
        </div>
        <ul className="space-y-2">
          {payload.frames.map((frame) => (
            <li key={`${frame.name}-${frame.width}`} className="rounded-control bg-canvas px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-semibold text-foreground">{frame.name}</p>
                <span className="shrink-0 rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] font-semibold text-muted">
                  PLANNED · {viewportLabel(frame.width)} {frame.width}px
                </span>
              </div>
              <p className="mt-0.5 truncate text-[11px] text-muted">
                {frame.sections.map((section) => section.name).join(' / ') || 'No sections'}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <div className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <PackageCheck aria-hidden="true" size={16} className="text-primary" />
          Editable manifest payload
        </h3>
        <p className="mt-1 text-xs text-muted">
          Schema <code className="font-mono text-foreground">{payload.schema}</code> · built from project manifest v{payload.manifest_version}
        </p>
        <dl className="mt-3 space-y-2">
          <div className="rounded-control bg-canvas px-3 py-2.5">
            <dt className="text-xs font-semibold text-foreground">Colour tokens</dt>
            <dd className="mt-1 flex flex-wrap gap-1.5">
              {payload.tokens.colors.length > 0 ? (
                payload.tokens.colors.slice(0, 12).map((color) => (
                  <span
                    key={color.name}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] text-muted"
                  >
                    <span
                      aria-hidden="true"
                      className="size-2.5 rounded-full border border-border"
                      style={{ background: color.value }}
                    />
                    {color.name.replace('color/', '')} ({color.value})
                  </span>
                ))
              ) : (
                <span className="text-[11px] text-muted">No colour tokens in manifest.</span>
              )}
            </dd>
          </div>
          <div className="rounded-control bg-canvas px-3 py-2.5">
            <dt className="text-xs font-semibold text-foreground">Typography</dt>
            <dd className="mt-0.5 text-[11px] text-muted">
              Primary font: {payload.tokens.font || 'Inter'} (plugin falls back honestly if unavailable in Figma Desktop)
            </dd>
          </div>
          <div className="rounded-control bg-canvas px-3 py-2.5">
            <dt className="text-xs font-semibold text-foreground">Reusable buttons</dt>
            <dd className="mt-0.5 text-[11px] text-muted">
              {payload.buttons.length > 0 ? payload.buttons.join(' · ') : 'None extracted from analysis/manifest.'}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  )
}
