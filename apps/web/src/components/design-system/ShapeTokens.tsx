import { useTheme } from '../../providers/ThemeProvider'
import { designSystemDemo } from '../../data/designSystemDemo'
import { DesignSystemSection } from './DesignSystemSection'

export function ShapeTokens() {
  const { theme } = useTheme()

  return (
    <>
      <DesignSystemSection
        id="border-radius"
        title="Border Radius"
        description="Illustrative radius tokens applied to preview shapes."
      >
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {designSystemDemo.radii.map((token) => (
            <li key={token.name} className="rounded-control border border-border bg-canvas p-3">
              <span
                aria-hidden="true"
                className="block h-12 w-full border-2 border-primary bg-primary-subtle"
                style={{ borderRadius: token.value }}
              />
              <p className="mt-2 break-all font-mono text-[11px] font-medium text-foreground">{token.name}</p>
              <p className="mt-0.5 text-xs text-muted">{token.label} · {token.value}</p>
            </li>
          ))}
        </ul>
      </DesignSystemSection>

      <DesignSystemSection
        id="shadows"
        title="Shadows"
        description={`Illustrative shadow previews for the ${theme} theme.`}
      >
        <ul className="grid gap-3 sm:grid-cols-3">
          {designSystemDemo.shadows.map((token) => (
            <li key={token.name} className="rounded-control border border-border bg-canvas p-3">
              <span
                aria-hidden="true"
                className="block h-14 rounded-control border border-border bg-surface"
                style={{ boxShadow: token[theme] }}
              />
              <p className="mt-3 break-all font-mono text-[11px] font-medium text-foreground">{token.name}</p>
              <p className="mt-0.5 text-xs text-muted">{token.label}</p>
            </li>
          ))}
        </ul>
      </DesignSystemSection>
    </>
  )
}
