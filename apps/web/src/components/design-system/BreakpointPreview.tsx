import { Monitor, Smartphone, Tablet } from 'lucide-react'
import { designSystemDemo } from '../../data/designSystemDemo'
import { DesignSystemSection } from './DesignSystemSection'

const breakpointIcons = {
  mobile: Smartphone,
  tablet: Tablet,
  desktop: Monitor,
}

function formatRange(minWidth: number, maxWidth?: number) {
  if (maxWidth === undefined) {
    return `≥ ${minWidth}px`
  }
  if (minWidth === 0) {
    return `0–${maxWidth}px`
  }
  return `${minWidth}–${maxWidth}px`
}

export function BreakpointPreview() {
  return (
    <DesignSystemSection
      id="responsive-breakpoints"
      title="Responsive Breakpoints"
      description="Illustrative ranges for this demo only; these values are not extracted from the reference website."
      className="lg:col-span-2"
    >
      <ul className="grid gap-3 md:grid-cols-3">
        {designSystemDemo.breakpoints.map((token) => {
          const Icon = breakpointIcons[token.device]

          return (
            <li key={token.name} className="rounded-control border border-border bg-canvas p-3 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Icon aria-hidden="true" size={16} className="text-primary" />
                  {token.label}
                </span>
                <span className="rounded-full bg-primary-subtle px-2 py-0.5 text-[9px] font-bold tracking-wide text-foreground">
                  DEMO
                </span>
              </div>
              <p className="mt-2 font-mono text-sm text-foreground">{formatRange(token.minWidth, token.maxWidth)}</p>
              <div className="mt-3 flex h-8 items-end rounded-control border border-border bg-surface p-1.5">
                <span
                  aria-hidden="true"
                  className="h-3 rounded-sm bg-primary"
                  style={{ width: `${token.diagramWidthPercent}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-muted">{token.name}</p>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-xs leading-5 text-muted">
        The bars are a visual guide only; they do not represent a measured source viewport.
      </p>
    </DesignSystemSection>
  )
}
