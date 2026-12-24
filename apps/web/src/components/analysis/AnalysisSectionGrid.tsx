import {
  Blocks,
  Globe2,
  LayoutGrid,
  MousePointerClick,
  Network,
  Palette,
  Route,
  Smartphone,
  Type,
} from 'lucide-react'
import {
  observeValue,
  type ApiAnalysisResult,
  type AnalysisSectionId,
} from '../../types/analysis'

const sectionIcons = {
  overview: Globe2,
  structure: Network,
  navigation: Route,
  palette: Palette,
  typography: Type,
  layout: LayoutGrid,
  components: Blocks,
  responsive: Smartphone,
  interactions: MousePointerClick,
} satisfies Record<AnalysisSectionId, typeof Globe2>

type SectionBadge = 'OBSERVED' | 'INFERRED' | 'UNAVAILABLE' | 'VERIFIED' | 'SKIPPED'

interface BuiltSection {
  id: AnalysisSectionId
  title: string
  badge: SectionBadge
  summary: string
  details: string[]
  colors?: Array<{
    key: string
    name: string
    value: string
    role?: string | null
    provenance?: string | null
    confidence?: number | null
  }>
  screenshots?: Array<{ label: string; url: string; overflow: boolean; size: string }>
}

function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

function badgeClasses(badge: SectionBadge): string {
  switch (badge) {
    case 'VERIFIED':
      return 'bg-green-100 text-green-900 dark:bg-green-950/60 dark:text-green-200'
    case 'INFERRED':
      return 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
    case 'SKIPPED':
    case 'UNAVAILABLE':
      return 'bg-canvas text-muted border border-border'
    default:
      return 'bg-primary-subtle text-foreground'
  }
}

function buildSections(result: ApiAnalysisResult): BuiltSection[] {
  const sections: BuiltSection[] = []
  const metrics = result.metrics ?? null

  const title = observeValue(result.metadata.title)
  const description = observeValue(result.metadata.description)
  const language = observeValue(result.metadata.language)
  const canonical = observeValue(result.metadata.canonical_url)
  const statusCode = observeValue(result.source.status_code)
  const finalUrl = observeValue(result.source.final_url)
  const inspectedAt = observeValue(result.source.inspected_at)

  sections.push({
    id: 'overview',
    title: 'Overview',
    badge: metrics?.browser_status === 'verified' ? 'VERIFIED' : 'OBSERVED',
    summary: description || 'No meta description was declared on the page.',
    details: [
      `Page title: ${title || '(missing)'}`,
      `Language: ${language || '(not declared)'}`,
      `HTTP status: ${statusCode ?? '(unknown)'}`,
      `Final URL: ${finalUrl || '(unknown)'}`,
      ...(canonical ? [`Canonical: ${canonical}`] : []),
      ...(inspectedAt ? [`Inspected at: ${inspectedAt}`] : []),
      `Mode: ${result.mode === 'fixture' ? 'bundled fixture' : 'live website fetch'} (${metrics?.analysis_mode === 'browser_verified' ? 'browser-verified' : 'static HTML only'})`,
    ],
  })

  const rawSections = observeValue(result.sections) ?? []
  sections.push({
    id: 'structure',
    title: 'Page structure',
    badge: rawSections.length ? 'OBSERVED' : 'UNAVAILABLE',
    summary: rawSections.length
      ? `${plural(rawSections.length, 'content section')} detected from heading structure.`
      : 'No heading-based content sections were detected.',
    details: rawSections.map((section) => {
      const heading = observeValue(section.heading) || '(untitled)'
      const level = observeValue(section.heading_level) ?? 1
      const text = observeValue(section.text) || ''
      return `H${level} · ${heading}${text ? ` — ${text.slice(0, 120)}${text.length > 120 ? '…' : ''}` : ''}`
    }),
  })

  const navItems = observeValue(result.navigation) ?? []
  const totalLinks = metrics?.total_links ?? navItems.length
  const uniqueLinks = metrics?.unique_links ?? navItems.length
  const dupRemoved = metrics?.duplicate_links_removed ?? Math.max(0, totalLinks - uniqueLinks)
  sections.push({
    id: 'navigation',
    title: 'Navigation',
    badge: navItems.length ? 'OBSERVED' : 'UNAVAILABLE',
    summary: `${uniqueLinks} unique / ${totalLinks} total links (${dupRemoved} duplicates merged).`,
    details: navItems.map((item) => {
      const label = observeValue(item.label) || '(no label)'
      const href = item.normalized_url || observeValue(item.href) || ''
      const category = item.category || 'content'
      const occ = item.occurrences && item.occurrences > 1 ? ` · ${item.occurrences}×` : ''
      const ext = item.is_external ? ' [external]' : ''
      return `[${category}] ${label} → ${href}${occ}${ext}`
    }),
  })

  const colors = observeValue(result.colors) ?? []
  const semanticColors = colors.filter(
    (c) =>
      c.role &&
      ['background', 'text', 'primary', 'secondary', 'border', 'accent'].includes(c.role),
  )
  sections.push({
    id: 'palette',
    title: 'Color palette',
    badge: semanticColors.length ? 'INFERRED' : colors.length ? 'OBSERVED' : 'UNAVAILABLE',
    summary: colors.length
      ? `${metrics?.semantic_color_tokens ?? semanticColors.length} semantic tokens / ${metrics?.raw_colors ?? colors.length} raw colors (${metrics?.transparent_colors ?? 0} transparent, ${metrics?.gradient_colors ?? 0} gradient stops).`
      : 'No CSS colors were declared inline or in style blocks.',
    details: colors.map((color) => {
      const norm = color.normalized_value || observeValue(color.value) || ''
      const raw = observeValue(color.value) || ''
      const prop = observeValue(color.css_property) || 'unknown'
      const count = observeValue(color.usage_count) ?? 0
      const role = color.role ? ` [${color.role}]` : ''
      const conf = color.confidence != null ? ` (conf ${Math.round(color.confidence * 100)}%)` : ''
      const varNote = color.source_variable ? ` via ${color.source_variable}` : ''
      const displayVal = raw && raw !== norm ? `${norm} (${raw})` : norm
      return `${displayVal}${role}${conf} · ${prop}${varNote} · ${count}×`
    }),
    colors: colors.slice(0, 12).map((color, index) => {
      const value = color.normalized_value || observeValue(color.value) || ''
      return {
        key: `${value}-${color.role ?? 'c'}-${index}`,
        name: color.role || `Color ${index + 1}`,
        value,
        role: color.role,
        provenance: color.provenance,
        confidence: color.confidence,
      }
    }),
  })

  const typography = observeValue(result.typography)
  const resolvedFamilies =
    typography?.resolved_font_families ?? (typography ? observeValue(typography.font_families) ?? [] : [])
  const fallbackFonts = typography?.fallback_fonts ?? []
  const unresolvedVars = typography?.unresolved_variables ?? []
  const sizes = typography ? observeValue(typography.font_sizes_px) ?? [] : []
  const weights = typography ? observeValue(typography.font_weights) ?? [] : []
  const lineHeights = typography ? observeValue(typography.line_heights_px) ?? [] : []
  const letterSpacings = typography?.letter_spacings ?? []
  const hierarchy = typography?.hierarchy ?? []
  sections.push({
    id: 'typography',
    title: 'Typography',
    badge: resolvedFamilies.length ? 'OBSERVED' : 'UNAVAILABLE',
    summary: `${resolvedFamilies.length} resolved font families / ${metrics?.raw_font_declarations ?? typography?.raw_font_declarations?.length ?? 0} raw declarations (${fallbackFonts.length} fallbacks filtered).`,
    details: [
      `Resolved families: ${resolvedFamilies.join(', ') || '(none)'}`,
      ...(fallbackFonts.length ? [`Filtered fallbacks: ${fallbackFonts.join(', ')}`] : []),
      ...(unresolvedVars.length ? [`Unresolved CSS vars: ${unresolvedVars.join(', ')}`] : []),
      `Sizes: ${sizes.length ? `${sizes.join(', ')} px` : '(none declared in px/rem/em)'}`,
      `Weights: ${weights.join(', ') || '(none)'}`,
      `Line heights: ${lineHeights.length ? `${lineHeights.join(', ')} px` : '(none declared)'}`,
      ...(letterSpacings.length ? [`Letter spacings: ${letterSpacings.join(', ')}`] : []),
      ...hierarchy.slice(0, 6).map(
        (entry) =>
          `[${entry.category}] ${entry.selector}: ${entry.font_family ?? 'inherit'}${entry.font_size_px ? ` · ${entry.font_size_px}px` : ''}${entry.font_weight ? ` · ${entry.font_weight}` : ''}`,
      ),
    ],
  })

  const buttons = observeValue(result.controls.buttons) ?? []
  const forms = observeValue(result.controls.forms) ?? []
  const fieldCount = forms.reduce(
    (total, form) => total + (observeValue(form.fields)?.length ?? 0),
    0,
  )
  const rawElems = metrics?.raw_interactive_elements ?? result.controls.raw_element_count ?? buttons.length + fieldCount
  const uniquePatterns = metrics?.unique_component_patterns ?? result.controls.unique_pattern_count ?? buttons.length + forms.length
  sections.push({
    id: 'components',
    title: 'Components & controls',
    badge: rawElems > 0 ? 'OBSERVED' : 'UNAVAILABLE',
    summary: `${uniquePatterns} unique patterns / ${rawElems} raw interactive elements (${plural(buttons.length, 'button')}, ${plural(forms.length, 'form')}, ${plural(fieldCount, 'field')}).`,
    details: [
      ...buttons.map((button) => {
        const label = button.accessible_name || observeValue(button.label) || '(unlabelled)'
        const tag = button.element_tag || 'button'
        const role = button.role || 'button'
        const occ = button.occurrences && button.occurrences > 1 ? ` · ${button.occurrences}×` : ''
        const sel = button.selector ? ` (${button.selector})` : ''
        const disabled = observeValue(button.disabled) ? ' [disabled]' : ''
        return `${tag}[role=${role}]: “${label}”${sel}${occ}${disabled}`
      }),
      ...forms.map((form) => {
        const action = observeValue(form.action) || '(no action)'
        const method = observeValue(form.method) || 'get'
        const fields = observeValue(form.fields) ?? []
        const names = fields
          .map((field) => field.accessible_name || observeValue(field.label) || observeValue(field.name) || observeValue(field.type) || '?')
          .join(', ')
        return `Form ${method.toUpperCase()} ${action} — fields: ${names || '(none)'}`
      }),
    ],
  })

  const assets = observeValue(result.assets) ?? []
  const verifiedCount = metrics?.verified_assets ?? assets.filter((a) => a.verification_status === 'verified').length
  const brokenCount = metrics?.broken_assets ?? assets.filter((a) => a.verification_status === 'broken').length
  const blockedCount = metrics?.blocked_assets ?? assets.filter((a) => a.verification_status === 'blocked').length
  sections.push({
    id: 'interactions',
    title: 'Assets',
    badge: verifiedCount > 0 ? 'VERIFIED' : assets.length > 0 ? 'OBSERVED' : 'UNAVAILABLE',
    summary: `${verifiedCount} verified / ${metrics?.extracted_assets ?? assets.length} extracted (${brokenCount} broken, ${blockedCount} blocked, ${metrics?.unverified_assets ?? 0} unverified).`,
    details: assets.map((asset) => {
      const src = asset.normalized_url || observeValue(asset.src) || '(no src)'
      const alt = observeValue(asset.alt) || '(no alt text)'
      const status = asset.verification_status || 'unverified'
      const http = asset.http_status ? ` HTTP ${asset.http_status}` : ''
      const err = asset.verification_error ? ` — ${asset.verification_error}` : ''
      const sourceType = asset.source_type || 'img'
      const occ = asset.occurrences && asset.occurrences > 1 ? ` · ${asset.occurrences}×` : ''
      return `[${status}${http}] (${sourceType}) ${src} — “${alt}”${occ}${err}`
    }),
  })

  const responsiveItems = observeValue(result.responsive) ?? []
  const browserVerified = metrics?.browser_status === 'verified' && responsiveItems.length > 0
  const skipReason =
    metrics?.browser_skip_reason ||
    (result.responsive.provenance === 'unavailable' ? result.responsive.reason : null) ||
    'Static markup cannot prove rendered layout; browser checks were skipped.'
  sections.push({
    id: 'layout',
    title: 'Layout & responsive',
    badge: browserVerified ? 'VERIFIED' : 'SKIPPED',
    summary: browserVerified
      ? `Browser-verified at ${responsiveItems.length} viewports (desktop, tablet, mobile).`
      : skipReason,
    details: browserVerified
      ? [
          ...responsiveItems.map((vp) => {
            const dims = observeValue(vp.viewport)
            const label = vp.viewport_label || (dims ? `${dims.width_px}x${dims.height_px}` : 'viewport')
            const overflow = observeValue(vp.horizontal_overflow)
            const headings = observeValue(vp.visible_heading_count) ?? 0
            const navVis = observeValue(vp.navigation_visible)
            return `${label} (${dims ? `${dims.width_px}×${dims.height_px}` : '?'}): overflow=${overflow ? 'YES' : 'no'} · nav=${navVis ? 'visible' : 'hidden'} · headings=${headings} · doc=${vp.document_width_px ?? '?'}×${vp.document_height_px ?? '?'}`
          }),
          `Console errors: ${metrics?.console_errors.length ?? 0} · Failed network requests: ${metrics?.failed_requests.length ?? 0}`,
          ...(metrics?.console_errors.slice(0, 5).map((e) => `Console: ${e}`) ?? []),
          ...(metrics?.failed_requests.slice(0, 5).map((e) => `Network: ${e}`) ?? []),
        ]
      : [
          'Static HTML cannot prove rendered layout, overflow, or breakpoint behavior.',
          'Install Playwright + Chromium to enable live viewport rendering and screenshot capture.',
        ],
    screenshots: browserVerified
      ? responsiveItems
          .filter((vp) => Boolean(vp.screenshot_url))
          .map((vp) => {
            const dims = observeValue(vp.viewport)
            return {
              label: vp.viewport_label || 'viewport',
              url: vp.screenshot_url as string,
              overflow: Boolean(observeValue(vp.horizontal_overflow)),
              size: dims ? `${dims.width_px}×${dims.height_px}` : '',
            }
          })
      : undefined,
  })

  const warnings = result.warnings
  const truncation = result.truncation
  sections.push({
    id: 'responsive',
    title: 'Warnings & limits',
    badge: warnings.length ? 'OBSERVED' : 'VERIFIED',
    summary: warnings.length
      ? `${plural(warnings.length, 'warning')} raised during analysis.`
      : 'No warnings were raised during analysis.',
    details: [
      ...warnings.map((warning) => `[${warning.code}] (${warning.provenance}) ${warning.message}`),
      ...(warnings.length === 0 ? ['No missing-metadata warnings.'] : []),
      truncation.truncated
        ? `Result truncated to protect limits: ${truncation.limits_hit.join(', ')}`
        : 'No extraction limits were hit.',
    ],
  })

  return sections
}

interface AnalysisSectionGridProps {
  result: ApiAnalysisResult | null
}

export function AnalysisSectionGrid({ result }: AnalysisSectionGridProps) {
  if (!result) {
    return (
      <section aria-labelledby="analysis-sections-heading" className="space-y-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.12em] text-primary">ANALYSIS SECTIONS</p>
          <h2 id="analysis-sections-heading" className="mt-1 text-lg font-semibold text-foreground">
            Website analysis details
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            Run the analysis to populate these sections with observed findings.
          </p>
        </div>
        <p className="rounded-card border border-dashed border-border bg-surface px-4 py-6 text-sm text-muted">
          No analysis result yet. Nothing has been inspected for this project.
        </p>
      </section>
    )
  }

  const sections = buildSections(result)
  const metrics = result.metrics ?? null

  return (
    <section aria-labelledby="analysis-sections-heading" className="space-y-4">
      <div>
        <p className="text-xs font-semibold tracking-[0.12em] text-primary">ANALYSIS SECTIONS</p>
        <h2 id="analysis-sections-heading" className="mt-1 text-lg font-semibold text-foreground">
          Website analysis details
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted">
          Every value below is labelled with its provenance, verification status, and limitations.
        </p>
      </div>

      {metrics && (
        <div
          aria-label="Analysis summary metrics"
          className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3"
        >
          <MetricTile
            label="Links (unique / total)"
            value={`${metrics.unique_links} / ${metrics.total_links}`}
            note={`${metrics.duplicate_links_removed} duplicates removed`}
          />
          <MetricTile
            label="Colors (semantic / raw)"
            value={`${metrics.semantic_color_tokens} / ${metrics.raw_colors}`}
            note={`${metrics.transparent_colors} transparent · ${metrics.gradient_colors} gradient`}
          />
          <MetricTile
            label="Fonts (resolved / raw)"
            value={`${metrics.resolved_font_families} / ${metrics.raw_font_declarations}`}
            note={`${metrics.fallback_fonts_filtered} fallbacks filtered`}
          />
          <MetricTile
            label="Components (patterns / raw)"
            value={`${metrics.unique_component_patterns} / ${metrics.raw_interactive_elements}`}
            note="Deduplicated interactive patterns"
          />
          <MetricTile
            label="Assets (verified / extracted)"
            value={`${metrics.verified_assets} / ${metrics.extracted_assets}`}
            note={`${metrics.broken_assets} broken · ${metrics.blocked_assets} blocked · ${metrics.unverified_assets} unverified`}
          />
          <MetricTile
            label="Verification mode"
            value={metrics.analysis_mode === 'browser_verified' ? 'Browser-verified' : 'Static HTML'}
            note={`Browser checks: ${metrics.browser_status}`}
          />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {sections.map((section) => {
          const Icon = sectionIcons[section.id]

          return (
            <article
              key={section.id}
              aria-labelledby={`analysis-${section.id}-heading`}
              className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary-subtle text-primary">
                    <Icon aria-hidden="true" size={17} />
                  </span>
                  <h3
                    id={`analysis-${section.id}-heading`}
                    className="break-words text-sm font-semibold text-foreground"
                  >
                    {section.title}
                  </h3>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold tracking-wide ${badgeClasses(section.badge)}`}
                >
                  {section.badge}
                </span>
              </div>

              <p className="mt-3 text-xs leading-5 text-muted">{section.summary}</p>
              {section.colors && section.colors.length > 0 && (
                <ul aria-label="Extracted color palette" className="mt-3 flex flex-wrap gap-2">
                  {section.colors.map((color) => (
                    <li
                      key={color.key}
                      className="flex items-center gap-2 rounded-control border border-border bg-canvas px-2 py-1.5"
                    >
                      <span
                        aria-hidden="true"
                        className="size-4 rounded-full border border-border"
                        style={{ backgroundColor: color.value }}
                      />
                      <span className="font-mono text-xs text-foreground">{color.value}</span>
                      {color.role && (
                        <span className="text-[10px] font-medium text-muted">{color.role}</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {section.screenshots && section.screenshots.length > 0 && (
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  {section.screenshots.map((shot) => (
                    <figure
                      key={shot.label}
                      className="overflow-hidden rounded-control border border-border bg-canvas"
                    >
                      <img
                        src={shot.url}
                        alt={`Browser-captured ${shot.label} viewport (${shot.size})`}
                        className="aspect-[4/3] w-full object-cover object-top"
                      />
                      <figcaption className="px-2 py-1 text-[10px] text-muted">
                        {shot.label} · {shot.size}
                        {shot.overflow ? ' · overflow' : ''}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              )}
              {section.details.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {section.details.map((detail, index) => (
                    <li key={`${section.id}-${index}`} className="flex gap-2 text-xs leading-5 text-foreground">
                      <span aria-hidden="true" className="mt-1.5 size-1 shrink-0 rounded-full bg-primary" />
                      <span className="min-w-0 break-words">{detail}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 rounded-control bg-canvas px-3 py-3 text-xs leading-5 text-muted">
                  No items were detected in this section.
                </p>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}

function MetricTile({
  label,
  value,
  note,
}: {
  label: string
  value: string
  note: string
}) {
  return (
    <div className="rounded-control border border-border bg-surface px-3 py-2.5 shadow-card">
      <p className="text-[11px] font-medium text-muted">{label}</p>
      <p className="mt-0.5 text-base font-bold text-foreground">{value}</p>
      <p className="mt-0.5 text-[11px] text-muted">{note}</p>
    </div>
  )
}
