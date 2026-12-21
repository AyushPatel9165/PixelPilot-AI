import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, Boxes, Layers, Link2, Palette, RefreshCw, Sparkles, Type } from 'lucide-react'
import { Link, useOutletContext } from 'react-router-dom'
import { generateDesignSystem, getLatestManifest } from '../api/manifests'
import { toApiError } from '../api/client'
import type { ApiManifestImportResponse, ManifestProvenance } from '../types/manifest'
import type { ProjectWorkspace } from '../types/project'

function provenanceBadge(provenance: ManifestProvenance) {
  switch (provenance.state) {
    case 'observed':
      return (
        <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold tracking-wide text-green-800 dark:bg-green-950/60 dark:text-green-300">
          OBSERVED
        </span>
      )
    case 'inferred':
      return (
        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold tracking-wide text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
          INFERRED{provenance.confidence != null ? ` · ${Math.round(provenance.confidence * 100)}%` : ''}
        </span>
      )
    case 'unavailable':
      return (
        <span className="rounded-full bg-canvas px-2 py-0.5 text-[10px] font-bold tracking-wide text-muted">
          UNAVAILABLE
        </span>
      )
    default:
      return (
        <span className="rounded-full bg-primary-subtle px-2 py-0.5 text-[10px] font-bold tracking-wide text-primary">
          IMPORTED
        </span>
      )
  }
}

function SectionCard({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: React.ReactNode
  title: string
  subtitle?: string
  children: React.ReactNode
}) {
  return (
    <section className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary-subtle text-primary">
          {icon}
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {subtitle && <p className="truncate text-xs text-muted">{subtitle}</p>}
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

export function ProjectDesignSystemPage() {
  const project = useOutletContext<ProjectWorkspace>()
  const [entry, setEntry] = useState<ApiManifestImportResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const latest = await getLatestManifest(project.id)
      setEntry(latest)
      setError(null)
    } catch (caught) {
      setError(toApiError(caught).message)
    } finally {
      setLoading(false)
    }
  }, [project.id])

  useEffect(() => {
    setLoading(true)
    void load()
  }, [load])

  async function generate() {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const result = await generateDesignSystem(project.id)
      setEntry(result)
      setNotice(
        result.duplicate
          ? `Identical to version ${result.version} — deduplicated by content hash.`
          : `Design manifest version ${result.version} created from the latest analysis.`,
      )
    } catch (caught) {
      setError(toApiError(caught).message)
    } finally {
      setBusy(false)
    }
  }

  const manifest = entry?.manifest ?? null

  if (loading) {
    return (
      <div className="space-y-6">
        <header>
          <p className="text-xs font-semibold tracking-[0.12em] text-primary">
            PROJECT WORKFLOW / DESIGN SYSTEM
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Design System
          </h1>
        </header>
        <p
          aria-busy="true"
          className="flex items-center gap-2 rounded-card border border-border bg-surface px-4 py-4 text-sm text-muted shadow-card"
        >
          <RefreshCw aria-hidden="true" size={15} className="animate-spin" />
          Loading design manifest…
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.12em] text-primary">
            PROJECT WORKFLOW / DESIGN SYSTEM
          </p>
          <h1 className="mt-2 break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Design System
          </h1>
          <p className="mt-2 max-w-3xl break-words text-sm leading-6 text-muted">
            Versioned design manifest generated from the observed analysis of{' '}
            <span className="font-medium text-foreground">{project.name}</span> — colors,
            typography and components with provenance on every token.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void generate()}
          disabled={busy}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 dark:text-[#192233]"
        >
          <Sparkles aria-hidden="true" size={16} />
          {busy ? 'Generating…' : manifest ? 'Regenerate from analysis' : 'Generate design system'}
        </button>
      </header>

      {notice && (
        <div
          role="status"
          className="rounded-control border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200"
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-control border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <p className="flex min-w-0 items-start gap-2 break-words">
              <AlertCircle aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
              {error}
            </p>
            {!manifest && (
              <Link
                to={`/projects/${project.id}/analysis`}
                className="shrink-0 rounded-control border border-red-300 px-3 py-1 text-xs font-semibold hover:bg-red-100 dark:border-red-900 dark:hover:bg-red-950"
              >
                Go to Website Analysis
              </Link>
            )}
          </div>
        </div>
      )}

      {!manifest ? (
        <section className="rounded-card border border-dashed border-border bg-surface px-6 py-10 text-center shadow-card">
          <span className="mx-auto grid size-12 place-items-center rounded-control bg-primary-subtle text-primary">
            <Sparkles aria-hidden="true" size={22} />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-foreground">
            No design manifest yet
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted">
            The design system is projected from a completed website analysis. Run the
            analysis stage first, then generate the manifest here — or press the button
            above to try now.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link
              to={`/projects/${project.id}/analysis`}
              className="inline-flex min-h-10 items-center justify-center rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover dark:text-[#192233]"
            >
              Open Website Analysis
            </Link>
          </div>
        </section>
      ) : (
        <>
          <div className="flex flex-wrap gap-3 rounded-card border border-border bg-surface px-4 py-3 text-xs text-muted shadow-card">
            <span>
              <span className="font-semibold text-foreground">Version</span> {entry?.version}
            </span>
            <span>
              <span className="font-semibold text-foreground">Status</span> {manifest.extraction.status}
            </span>
            <span>
              <span className="font-semibold text-foreground">Tool</span> {manifest.extraction.tool ?? '—'}
            </span>
            <span>
              <span className="font-semibold text-foreground">Source</span> {manifest.source.name ?? manifest.source.source_id}
            </span>
            <span className="truncate">
              <span className="font-semibold text-foreground">Hash</span> {(entry?.content_hash ?? '').slice(0, 12)}…
            </span>
            <span>
              <span className="font-semibold text-foreground">Extracted</span>{' '}
              {manifest.extraction.extracted_at
                ? new Date(manifest.extraction.extracted_at).toLocaleString()
                : '—'}
            </span>
          </div>

          <div className="grid min-w-0 gap-4 lg:grid-cols-2">
            <SectionCard
              icon={<Palette aria-hidden="true" size={17} />}
              title="Color styles"
              subtitle={`${manifest.styles.colors.length} styles · ${manifest.styles.variables.length} variables`}
            >
              {manifest.styles.colors.length === 0 ? (
                <p className="text-xs text-muted">No colors were observed in the source CSS.</p>
              ) : (
                <ul className="space-y-2">
                  {manifest.styles.colors.map((style) => (
                    <li
                      key={style.name}
                      className="flex items-center gap-3 rounded-control border border-border bg-canvas px-3 py-2"
                    >
                      <span
                        aria-hidden="true"
                        className="size-7 shrink-0 rounded-full border border-border"
                        style={{ backgroundColor: style.value }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-foreground">
                          {style.name}
                        </span>
                        <span className="block font-mono text-[11px] text-muted">{style.value}</span>
                      </span>
                      {provenanceBadge(style.provenance)}
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>

            <SectionCard
              icon={<Type aria-hidden="true" size={17} />}
              title="Typography styles"
              subtitle={`${manifest.styles.typography.length} styles observed in CSS`}
            >
              {manifest.styles.typography.length === 0 ? (
                <p className="text-xs text-muted">No font families or sizes were declared.</p>
              ) : (
                <ul className="space-y-2">
                  {manifest.styles.typography.map((style) => (
                    <li
                      key={style.name}
                      className="flex items-center justify-between gap-3 rounded-control border border-border bg-canvas px-3 py-2"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold text-foreground">
                          {style.name}
                        </span>
                        <span className="block truncate text-[11px] text-muted">
                          {style.typography.font_family ?? 'family not declared'}
                          {style.typography.font_size != null && ` · ${style.typography.font_size}px`}
                          {style.typography.font_weight != null && ` · ${style.typography.font_weight}`}
                        </span>
                      </span>
                      {provenanceBadge(style.typography.provenance)}
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>

            <SectionCard
              icon={<Boxes aria-hidden="true" size={17} />}
              title="Components"
              subtitle={`${manifest.components.length} reusable definitions`}
            >
              {manifest.components.length === 0 ? (
                <p className="text-xs text-muted">No buttons or form fields were observed.</p>
              ) : (
                <ul className="space-y-2">
                  {manifest.components.map((component) => (
                    <li
                      key={component.id}
                      className="rounded-control border border-border bg-canvas px-3 py-2"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="truncate text-xs font-semibold text-foreground">
                          {component.name}
                        </span>
                        {provenanceBadge(component.provenance)}
                      </div>
                      {component.variants.length > 0 && (
                        <p className="mt-1 text-[11px] text-muted">
                          Variants: {component.variants.map((variant) => variant.name ?? variant.id).join(', ')}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>

            <SectionCard
              icon={<Layers aria-hidden="true" size={17} />}
              title="Structure"
              subtitle={`${manifest.pages.length} page · ${manifest.nodes.length} nodes`}
            >
              <ul className="space-y-2">
                {manifest.pages.map((page) => (
                  <li
                    key={page.id}
                    className="rounded-control border border-border bg-canvas px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-foreground">{page.name}</span>
                    <span className="ml-2 text-muted">frames: {page.frame_ids.join(', ') || '—'}</span>
                  </li>
                ))}
                {manifest.nodes
                  .filter((node) => node.node_type === 'SECTION')
                  .map((node) => (
                    <li
                      key={node.id}
                      className="flex items-center justify-between gap-2 rounded-control border border-border bg-canvas px-3 py-2 text-xs"
                    >
                      <span className="truncate text-foreground">{node.name ?? node.id}</span>
                      <span className="shrink-0 font-mono text-[10px] text-muted">{node.id}</span>
                    </li>
                  ))}
              </ul>
            </SectionCard>

            <SectionCard
              icon={<Link2 aria-hidden="true" size={17} />}
              title="Assets"
              subtitle={`${manifest.assets.length} referenced assets`}
            >
              {manifest.assets.length === 0 ? (
                <p className="text-xs text-muted">No image assets were referenced by the source.</p>
              ) : (
                <ul className="space-y-2">
                  {manifest.assets.map((asset) => (
                    <li
                      key={asset.id}
                      className="flex items-center justify-between gap-3 rounded-control border border-border bg-canvas px-3 py-2 text-xs"
                    >
                      <span className="min-w-0 truncate font-mono text-foreground">
                        {asset.local_reference ?? asset.source_url ?? asset.id}
                      </span>
                      <span className="shrink-0 rounded-full bg-canvas px-2 py-0.5 text-[10px] font-bold text-muted">
                        {asset.kind.toUpperCase()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>

            <SectionCard
              icon={<AlertCircle aria-hidden="true" size={17} />}
              title="Warnings & missing fields"
              subtitle="Honest gaps — nothing was invented"
            >
              <ul className="space-y-2 text-xs">
                {manifest.warnings.map((warning) => (
                  <li key={warning} className="flex gap-2 leading-5 text-foreground">
                    <span aria-hidden="true" className="mt-1.5 size-1 shrink-0 rounded-full bg-amber-500" />
                    <span className="min-w-0 break-words">{warning}</span>
                  </li>
                ))}
                {manifest.missing_fields.map((field) => (
                  <li key={field} className="flex gap-2 leading-5 text-muted">
                    <span aria-hidden="true" className="mt-1.5 size-1 shrink-0 rounded-full bg-border" />
                    <span className="min-w-0 break-words">missing: {field}</span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          </div>
        </>
      )}
    </div>
  )
}
