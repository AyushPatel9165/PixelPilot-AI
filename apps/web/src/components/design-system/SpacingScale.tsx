import { designSystemDemo } from '../../data/designSystemDemo'
import { DesignSystemSection } from './DesignSystemSection'

export function SpacingScale() {
  return (
    <DesignSystemSection
      id="spacing-scale"
      title="Spacing Scale"
      description="A consistent illustrative spacing scale with visual size indicators."
    >
      <ul className="space-y-3">
        {designSystemDemo.spacing.map((token) => (
          <li key={token.name} className="grid grid-cols-[5.5rem_minmax(0,1fr)_3rem] items-center gap-3">
            <code className="break-all font-mono text-xs text-foreground">{token.name}</code>
            <span className="block h-2 max-w-full rounded-full bg-primary" style={{ width: `${token.pixels}px` }} />
            <span className="text-right font-mono text-xs text-muted">{token.pixels}px</span>
          </li>
        ))}
      </ul>
    </DesignSystemSection>
  )
}
