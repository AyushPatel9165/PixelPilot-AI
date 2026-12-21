import { designSystemDemo } from '../../data/designSystemDemo'
import { DesignSystemSection } from './DesignSystemSection'

export function TypographyScale() {
  return (
    <DesignSystemSection
      id="typography"
      title="Typography"
      description="Illustrative font families, weights, sizes, and line heights."
      className="lg:col-span-2"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {designSystemDemo.typography.map((style) => {
          const family = designSystemDemo.fontFamilies[style.fontFamily]

          return (
            <article key={style.name} className="min-w-0 rounded-control border border-border bg-canvas p-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-foreground">{style.label}</h3>
                <code className="break-all font-mono text-[10px] text-muted">{style.name}</code>
              </div>
              <p
                className="mt-3 break-words text-foreground"
                style={{
                  fontFamily: family.stack,
                  fontSize: `${style.sizePx}px`,
                  fontWeight: style.weight,
                  lineHeight: style.lineHeight,
                }}
              >
                {style.sample}
              </p>
              <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-3 text-xs">
                <div>
                  <dt className="text-muted">Family</dt>
                  <dd className="mt-0.5 break-words font-medium text-foreground">{family.label}</dd>
                </div>
                <div>
                  <dt className="text-muted">Weight</dt>
                  <dd className="mt-0.5 font-medium text-foreground">{style.weight}</dd>
                </div>
                <div>
                  <dt className="text-muted">Size</dt>
                  <dd className="mt-0.5 font-medium text-foreground">{style.sizePx}px</dd>
                </div>
                <div>
                  <dt className="text-muted">Line height</dt>
                  <dd className="mt-0.5 font-medium text-foreground">{style.lineHeight}</dd>
                </div>
              </dl>
            </article>
          )
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <span className="text-xs font-medium text-muted">Weight scale:</span>
        {designSystemDemo.fontWeights.map((weight) => (
          <span key={weight.value} className="rounded-full bg-primary-subtle px-2.5 py-1 text-xs text-foreground">
            {weight.label} · {weight.value}
          </span>
        ))}
      </div>
    </DesignSystemSection>
  )
}
