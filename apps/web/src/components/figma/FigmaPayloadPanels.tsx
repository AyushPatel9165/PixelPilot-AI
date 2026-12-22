import { useEffect, useState } from 'react'
import { ExternalLink, Layers, PackageCheck } from 'lucide-react'
import { apiRequest } from '../../api/client'

interface PayloadFrame {
  name: string
  width: number
  background: string | null
  sections: { name: string; body: string }[]
}

interface FigmaPayload {
  schema: string
  tokens: { colors: { name: string; value: string }[]; font: string }
  buttons: string[]
  frames: PayloadFrame[]
  manifest_version: number
}

interface FigmaPayloadPanelsProps {
  projectId: string
  figmaFileUrl: string | null
}

/**
 * "Pages & frames" and "Editable output" panels from the real payload
 * endpoint — the same data the Figma plugin renders as editable nodes.
 */
export function FigmaPayloadPanels({ projectId, figmaFileUrl }: FigmaPayloadPanelsProps) {
  const [payload, setPayload] = useState<FigmaPayload | null>(null)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setMissing(false)
    void apiRequest<FigmaPayload>(
      `/api/v1/projects/${encodeURIComponent(projectId)}/figma/payload`,
      { signal: controller.signal },
    )
      .then(setPayload)
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const status = (error as { status?: number | null }).status
        if (status === 404) setMissing(true)
      })
    return () => controller.abort()
  }, [projectId])

  if (missing) {
    return (
      <section className="rounded-card border border-dashed border-border bg-surface px-5 py-6 text-center shadow-card">
        <p className="text-sm font-semibold text-foreground">No design payload yet</p>
        <p className="mx-auto mt-1 max-w-xl text-xs leading-5 text-muted">
          Run Website Analysis and generate the design system — the payload
          endpoint then serves tokens, frames, and sections for the plugin.
        </p>
      </section>
    )
  }

  if (!payload) {
    return (
      <p aria-busy="true" className="rounded-card border border-border bg-surface px-4 py-3 text-sm text-muted shadow-card">
        Loading payload panels…
      </p>
    )
  }

  const sectionCount = payload.frames.reduce((count, frame) => count + frame.sections.length, 0)

  return (
    <section className="grid gap-4 xl:grid-cols-2">
      <div className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
              <Layers aria-hidden="true" size={16} className="text-primary" />
              Pages &amp; frames
            </h2>
            <p className="mt-1 text-xs text-muted">
              {payload.frames.length} frame{payload.frames.length === 1 ? '' : 's'} ·{' '}
              {sectionCount} sections from manifest v{payload.manifest_version}
            </p>
          </div>
          {figmaFileUrl && (
            <a
              href={figmaFileUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-border bg-canvas px-3 text-xs font-semibold text-foreground hover:bg-surface"
            >
              Open Figma
              <ExternalLink aria-hidden="true" size={13} />
            </a>
          )}
        </div>
        <ul className="space-y-2">
          {payload.frames.map((frame) => (
            <li key={frame.name} className="rounded-control bg-canvas px-3 py-2.5">
              <p className="truncate text-xs font-semibold text-foreground">{frame.name}</p>
              <p className="mt-0.5 truncate text-[11px] text-muted">
                {frame.width}px ·{' '}
                {frame.sections.map((section) => section.name).join(' / ') || 'No sections'}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <div className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
          <PackageCheck aria-hidden="true" size={16} className="text-primary" />
          Editable output
        </h2>
        <p className="mt-1 text-xs text-muted">What the plugin builds as native Figma nodes</p>
        <dl className="mt-3 space-y-2">
          <div className="rounded-control bg-canvas px-3 py-2.5">
            <dt className="text-xs font-semibold text-foreground">Colour tokens</dt>
            <dd className="mt-0.5 flex flex-wrap gap-1.5">
              {payload.tokens.colors.slice(0, 8).map((color) => (
                <span
                  key={color.name}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] text-muted"
                >
                  <span
                    aria-hidden="true"
                    className="size-2.5 rounded-full border border-border"
                    style={{ background: color.value }}
                  />
                  {color.name.replace('color/', '')}
                </span>
              ))}
            </dd>
          </div>
          <div className="rounded-control bg-canvas px-3 py-2.5">
            <dt className="text-xs font-semibold text-foreground">Typography</dt>
            <dd className="mt-0.5 text-[11px] text-muted">
              {payload.tokens.font} · headings 40px / body 16px
            </dd>
          </div>
          <div className="rounded-control bg-canvas px-3 py-2.5">
            <dt className="text-xs font-semibold text-foreground">Buttons</dt>
            <dd className="mt-0.5 text-[11px] text-muted">
              {payload.buttons.length > 0 ? payload.buttons.join(' · ') : 'From manifest components'}
            </dd>
          </div>
          <div className="rounded-control bg-canvas px-3 py-2.5">
            <dt className="text-xs font-semibold text-foreground">Output status</dt>
            <dd className="mt-0.5 text-[11px] text-muted">
              Payload ready · fetch it from the panel above in the plugin
            </dd>
          </div>
        </dl>
      </div>
    </section>
  )
}
