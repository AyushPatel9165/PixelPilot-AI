import { designSystemDemo } from '../../data/designSystemDemo'
import { useTheme } from '../../providers/ThemeProvider'
import { DesignSystemSection } from './DesignSystemSection'

export function TokenSummary() {
  const { theme } = useTheme()
  const groups = [
    {
      label: 'Color',
      entries: designSystemDemo.colors.map((token) => ({
        name: `color.${token.name}`,
        value: token[theme],
      })),
    },
    {
      label: 'Typography',
      entries: designSystemDemo.typography.map((token) => ({
        name: token.name,
        value: `${token.sizePx}px / ${token.lineHeight} · ${token.weight}`,
      })),
    },
    {
      label: 'Font family',
      entries: Object.entries(designSystemDemo.fontFamilies).map(([name, token]) => ({
        name: `font.${name}`,
        value: token.label,
      })),
    },
    {
      label: 'Font weight',
      entries: designSystemDemo.fontWeights.map((token) => ({
        name: `weight.${token.value}`,
        value: token.label,
      })),
    },
    {
      label: 'Spacing',
      entries: designSystemDemo.spacing.map((token) => ({
        name: token.name,
        value: `${token.pixels}px`,
      })),
    },
    {
      label: 'Radius',
      entries: designSystemDemo.radii.map((token) => ({
        name: token.name,
        value: token.value,
      })),
    },
    {
      label: 'Shadow',
      entries: designSystemDemo.shadows.map((token) => ({
        name: token.name,
        value: token[theme],
      })),
    },
    {
      label: 'Breakpoint',
      entries: designSystemDemo.breakpoints.map((token) => ({
        name: token.name,
        value: token.maxWidth === undefined
          ? `≥ ${token.minWidth}px`
          : `${token.minWidth}–${token.maxWidth}px`,
      })),
    },
  ]

  return (
    <DesignSystemSection
      id="token-summary"
      title="Design Token Summary"
      description="Typed, reusable demo token data shown in a readable overview for the active theme."
      className="lg:col-span-2"
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {groups.map((group) => (
          <section key={group.label} aria-label={`${group.label} demo tokens`} className="min-w-0 rounded-control border border-border bg-canvas p-3">
            <h3 className="text-xs font-bold uppercase tracking-wide text-foreground">{group.label} <span className="text-primary">· DEMO</span></h3>
            <dl className="mt-3 space-y-2">
              {group.entries.map((entry) => (
                <div key={entry.name} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                  <dt className="min-w-0 break-all font-mono text-[10px] leading-5 text-muted">{entry.name}</dt>
                  <dd className="max-w-36 break-all text-right font-mono text-[10px] leading-5 text-foreground">{entry.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <p className="mt-4 border-t border-border pt-3 text-xs leading-5 text-muted">
        These illustrative values exist only in the frontend demo. No Figma variables or styles have been created.
      </p>
    </DesignSystemSection>
  )
}
