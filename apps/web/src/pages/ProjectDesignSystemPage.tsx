import { useOutletContext } from 'react-router-dom'
import { BreakpointPreview } from '../components/design-system/BreakpointPreview'
import { ColorPalette } from '../components/design-system/ColorPalette'
import { ComponentShowcase } from '../components/design-system/ComponentShowcase'
import { ShapeTokens } from '../components/design-system/ShapeTokens'
import { SpacingScale } from '../components/design-system/SpacingScale'
import { TokenSummary } from '../components/design-system/TokenSummary'
import { TypographyScale } from '../components/design-system/TypographyScale'
import type { ProjectWorkspace } from '../types/project'

export function ProjectDesignSystemPage() {
  const project = useOutletContext<ProjectWorkspace>()

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold tracking-[0.12em] text-primary">
          PROJECT WORKFLOW / DESIGN SYSTEM
        </p>
        <h1 className="mt-2 break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Design System
        </h1>
        <p className="mt-2 max-w-3xl break-words text-sm leading-6 text-muted">
          Illustrative token preview for <span className="font-medium text-foreground">{project.name}</span>.
          These values are not extracted from the project website or screenshots.
        </p>
      </header>

      <div role="note" className="rounded-control border border-primary/30 bg-primary-subtle px-4 py-3">
        <p className="text-xs font-bold tracking-wide text-foreground">DEMO TOKENS · NOT SOURCE-VERIFIED</p>
        <p className="mt-1 text-xs leading-5 text-muted">
          This preview uses the existing PixelPilot light/dark palette and sample design tokens. No website inspection has taken place, and no Figma variables or styles have been created.
        </p>
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <ColorPalette />
        <TypographyScale />
        <SpacingScale />
        <ShapeTokens />
        <BreakpointPreview />
        <ComponentShowcase />
        <TokenSummary />
      </div>
    </div>
  )
}
