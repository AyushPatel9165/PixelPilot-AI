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

interface BuiltSection {
  id: AnalysisSectionId
  title: string
  summary: string
  details: string[]
  colors?: Array<{ name: string; value: string }>
}

function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

function buildSections(result: ApiAnalysisResult): BuiltSection[] {
  const sections: BuiltSection[] = []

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
    summary: description || 'No meta description was declared on the page.',
    details: [
      `Page title: ${title || '(missing)'}`,
      `Language: ${language || '(not declared)'}`,
      `HTTP status: ${statusCode ?? '(unknown)'}`,
      `Final URL: ${finalUrl || '(unknown)'}`,
      ...(canonical ? [`Canonical: ${canonical}`] : []),
      ...(inspectedAt ? [`Inspected at: ${inspectedAt}`] : []),
      `Mode: ${result.mode === 'fixture' ? 'bundled fixture' : 'live website fetch'}`,
    ],
  })

  const rawSections = observeValue(result.sections) ?? []
  sections.push({
    id: 'structure',
    title: 'Page structure',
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
  sections.push({
    id: 'navigation',
    title: 'Navigation',
    summary: `${plural(navItems.length, 'link')} found in the document.`,
    details: navItems.map((item) => {
      const label = observeValue(item.label) || '(no label)'
      const href = observeValue(item.href) || ''
      const role = observeValue(item.role) || 'link'
      return `${label} → ${href} (${role})`
    }),
  })

  const colors = observeValue(result.colors) ?? []
  sections.push({
    id: 'palette',
    title: 'Color palette',
    summary: colors.length
      ? `${plural(colors.length, 'color')} declared in styles.`
      : 'No CSS colors were declared inline or in style blocks.',
    details: colors.map((color) => {
      const value = observeValue(color.value) || ''
      const prop = observeValue(color.css_property) || 'unknown'
      const count = observeValue(color.usage_count) ?? 0
      return `${value} · ${prop} · used ${count}×`
    }),
    colors: colors.slice(0, 8).map((color, index) => ({
      name: `Color ${index + 1}`,
      value: observeValue(color.value) || '',
    })),
  })

  const typography = observeValue(result.typography)
  const families = typography ? observeValue(typography.font_families) ?? [] : []
  const sizes = typography ? observeValue(typography.font_sizes_px) ?? [] : []
  const weights = typography ? observeValue(typography.font_weights) ?? [] : []
  const lineHeights = typography ? observeValue(typography.line_heights_px) ?? [] : []
  sections.push({
    id: 'typography',
    title: 'Typography',
    summary: families.length
      ? `${plural(families.length, 'font family')} observed in CSS.`
      : 'No font families were declared in the inspected CSS.',
    details: [
      `Families: ${families.join(', ') || '(none)'}`,
      `Sizes: ${sizes.length ? `${sizes.join(', ')} px` : '(none declared in px)'}`,
      `Weights: ${weights.join(', ') || '(none)'}`,
      `Line heights: ${lineHeights.length ? `${lineHeights.join(', ')} px` : '(none declared in px)'}`,
    ],
  })

  const buttons = observeValue(result.controls.buttons) ?? []
  const forms = observeValue(result.controls.forms) ?? []
  const fieldCount = forms.reduce(
    (total, form) => total + (observeValue(form.fields)?.length ?? 0),
    0,
  )
  sections.push({
    id: 'components',
    title: 'Components & controls',
    summary: `${plural(buttons.length, 'button')}, ${plural(forms.length, 'form')} and ${plural(fieldCount, 'form field')} detected.`,
    details: [
      ...buttons.map((button) => {
        const label = observeValue(button.label) || '(unlabelled)'
        const type = observeValue(button.type) || 'button'
        const disabled = observeValue(button.disabled) ? ' [disabled]' : ''
        return `Button: “${label}” (${type})${disabled}`
      }),
      ...forms.map((form) => {
        const action = observeValue(form.action) || '(no action)'
        const method = observeValue(form.method) || 'get'
        const fields = observeValue(form.fields) ?? []
        const names = fields
          .map((field) => observeValue(field.name) || observeValue(field.type) || '?')
          .join(', ')
        return `Form ${method.toUpperCase()} ${action} — fields: ${names || '(none)'}`
      }),
    ],
  })

  const assets = observeValue(result.assets) ?? []
  sections.push({
    id: 'interactions',
    title: 'Assets',
    summary: `${plural(assets.length, 'image asset')} referenced by the page.`,
    details: assets.map((asset) => {
      const src = observeValue(asset.src) || '(no src)'
      const alt = observeValue(asset.alt) || '(no alt text)'
      return `${src} — “${alt}”`
    }),
  })

  sections.push({
    id: 'layout',
    title: 'Layout & responsive',
    summary: 'Static markup cannot prove rendered layout.',
    details: [
      'Layout measurements, overflow checks and breakpoint behaviour require browser rendering and are reported as unavailable by the static analyser.',
      'Run the QA stage after code generation to validate the rebuilt layout at desktop, tablet and mobile viewports.',
    ],
  })

  const warnings = result.warnings
  const truncation = result.truncation
  sections.push({
    id: 'responsive',
    title: 'Warnings & limits',
    summary: warnings.length
      ? `${plural(warnings.length, 'warning')} raised during analysis.`
      : 'No warnings were raised during analysis.',
    details: [
      ...warnings.map((warning) => `[${warning.code}] ${warning.message}`),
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

  return (
    <section aria-labelledby="analysis-sections-heading" className="space-y-4">
      <div>
        <p className="text-xs font-semibold tracking-[0.12em] text-primary">ANALYSIS SECTIONS</p>
        <h2 id="analysis-sections-heading" className="mt-1 text-lg font-semibold text-foreground">
          Website analysis details
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted">
          Every value below was extracted by the analysis engine from the actual source and is labelled with its provenance.
        </p>
      </div>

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
                <span className="shrink-0 rounded-full bg-primary-subtle px-2 py-1 text-[10px] font-bold tracking-wide text-foreground">
                  OBSERVED
                </span>
              </div>

              <p className="mt-3 text-xs leading-5 text-muted">{section.summary}</p>
              {section.colors && section.colors.length > 0 && (
                <ul aria-label="Extracted color palette" className="mt-3 flex flex-wrap gap-2">
                  {section.colors.map((color) => (
                    <li
                      key={color.value}
                      className="flex items-center gap-2 rounded-control border border-border bg-canvas px-2 py-1.5"
                    >
                      <span
                        aria-hidden="true"
                        className="size-4 rounded-full border border-border"
                        style={{ backgroundColor: color.value }}
                      />
                      <span className="font-mono text-xs text-foreground">{color.value}</span>
                    </li>
                  ))}
                </ul>
              )}
              {section.details.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {section.details.map((detail) => (
                    <li key={detail} className="flex gap-2 text-xs leading-5 text-foreground">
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
