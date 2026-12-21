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
import { analysisDemoSections } from '../../data/analysisDemo'
import type { AnalysisSectionId } from '../../types/analysis'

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

interface AnalysisSectionGridProps {
  completed: boolean
}

export function AnalysisSectionGrid({ completed }: AnalysisSectionGridProps) {
  return (
    <section aria-labelledby="analysis-sections-heading" className="space-y-4">
      <div>
        <p className="text-xs font-semibold tracking-[0.12em] text-primary">ANALYSIS SECTIONS</p>
        <h2 id="analysis-sections-heading" className="mt-1 text-lg font-semibold text-foreground">
          Website analysis details
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted">
          {completed
            ? 'Every completed section below is illustrative DEMO content and was not extracted from your reference.'
            : 'Sections are available as a demo preview only; no source content has been inspected.'}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {analysisDemoSections.map((section) => {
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
                  <h3 id={`analysis-${section.id}-heading`} className="break-words text-sm font-semibold text-foreground">
                    {section.title}
                  </h3>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold tracking-wide ${
                  completed ? 'bg-primary-subtle text-foreground' : 'bg-canvas text-muted'
                }`}>
                  {completed ? 'DEMO' : 'NOT RUN'}
                </span>
              </div>

              {completed ? (
                <>
                  <p className="mt-3 text-xs leading-5 text-muted">{section.summary}</p>
                  {section.colors && (
                    <ul aria-label="Illustrative color palette" className="mt-3 flex flex-wrap gap-2">
                      {section.colors.map((color) => (
                        <li key={color.value} className="flex items-center gap-2 rounded-control border border-border bg-canvas px-2 py-1.5">
                          <span
                            aria-hidden="true"
                            className="size-4 rounded-full border border-border"
                            style={{ backgroundColor: color.value }}
                          />
                          <span className="text-xs text-foreground">{color.name} <span className="font-mono text-muted">{color.value}</span></span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <ul className="mt-3 space-y-2">
                    {section.details.map((detail) => (
                      <li key={detail} className="flex gap-2 text-xs leading-5 text-foreground">
                        <span aria-hidden="true" className="mt-1.5 size-1 shrink-0 rounded-full bg-primary" />
                        <span className="min-w-0 break-words">{detail}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="mt-3 rounded-control bg-canvas px-3 py-3 text-xs leading-5 text-muted">
                  No inspected data. Run the local demo preview to display clearly labeled example content.
                </p>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}
