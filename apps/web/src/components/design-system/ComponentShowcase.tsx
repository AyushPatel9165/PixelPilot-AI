import { CheckCircle2, Info, TriangleAlert } from 'lucide-react'
import { DesignSystemSection } from './DesignSystemSection'

const buttonVariants = [
  { label: 'Primary', className: 'bg-primary text-white hover:bg-primary-hover dark:text-[#192233]' },
  { label: 'Secondary', className: 'border border-border bg-canvas text-foreground hover:bg-primary-subtle' },
  { label: 'Outline', className: 'border border-primary bg-transparent text-primary hover:bg-primary-subtle' },
  { label: 'Disabled', className: 'bg-primary text-white opacity-50 dark:text-[#192233]' },
]

const badges = [
  { label: 'Success', className: 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200' },
  { label: 'In review', className: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200' },
  { label: 'Error', className: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200' },
  { label: 'Neutral', className: 'bg-primary-subtle text-foreground' },
]

export function ComponentShowcase() {
  return (
    <DesignSystemSection
      id="component-library"
      title="Component Library Preview"
      description="Illustrative component variants using the existing PixelPilot theme conventions; not Figma components."
      className="lg:col-span-2"
    >
      <div className="grid gap-4 xl:grid-cols-2">
        <section aria-labelledby="demo-buttons-heading" className="min-w-0 rounded-control border border-border bg-canvas p-3 sm:p-4">
          <h3 id="demo-buttons-heading" className="text-sm font-semibold text-foreground">Buttons</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {buttonVariants.map((variant) => (
              <button
                key={variant.label}
                type="button"
                disabled={variant.label === 'Disabled'}
                className={`min-h-9 rounded-control px-3 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed ${variant.className}`}
              >
                {variant.label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">Primary, secondary, outline, and disabled states.</p>
        </section>

        <section aria-labelledby="demo-inputs-heading" className="min-w-0 rounded-control border border-border bg-canvas p-3 sm:p-4">
          <h3 id="demo-inputs-heading" className="text-sm font-semibold text-foreground">Inputs</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-foreground">
              Default
              <input
                type="text"
                readOnly
                value="Sample input"
                className="mt-1 min-h-9 w-full min-w-0 rounded-control border border-border bg-surface px-3 text-sm text-foreground"
              />
            </label>
            <label className="block text-xs font-medium text-foreground">
              Disabled
              <input
                type="text"
                disabled
                value="Unavailable"
                className="mt-1 min-h-9 w-full min-w-0 rounded-control border border-border bg-canvas px-3 text-sm text-muted"
              />
            </label>
            <label className="block text-xs font-medium text-foreground sm:col-span-2">
              Error
              <input
                type="text"
                readOnly
                aria-invalid="true"
                value="name@"
                className="mt-1 min-h-9 w-full min-w-0 rounded-control border border-red-500 bg-surface px-3 text-sm text-foreground"
              />
              <span className="mt-1 block text-xs text-red-700 dark:text-red-300">Enter a valid email address.</span>
            </label>
          </div>
        </section>

        <section aria-labelledby="demo-badges-heading" className="min-w-0 rounded-control border border-border bg-canvas p-3 sm:p-4">
          <h3 id="demo-badges-heading" className="text-sm font-semibold text-foreground">Badges</h3>
          <ul className="mt-3 flex flex-wrap gap-2">
            {badges.map((badge) => (
              <li key={badge.label} className={`rounded-full px-2.5 py-1 text-xs font-medium ${badge.className}`}>
                {badge.label}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">Status labels with semantic color variants.</p>
        </section>

        <section aria-labelledby="demo-card-heading" className="min-w-0 rounded-control border border-border bg-canvas p-3 sm:p-4">
          <h3 id="demo-card-heading" className="text-sm font-semibold text-foreground">Card</h3>
          <article className="mt-3 rounded-card border border-border bg-surface p-3 shadow-card">
            <p className="text-xs font-semibold text-foreground">Example project card</p>
            <p className="mt-1 break-words text-xs leading-5 text-muted">A reusable surface with a title, description, and status.</p>
            <span className="mt-3 inline-flex rounded-full bg-primary-subtle px-2 py-1 text-[10px] font-medium text-foreground">
              Draft
            </span>
          </article>
        </section>

        <section aria-labelledby="demo-alerts-heading" className="min-w-0 rounded-control border border-border bg-canvas p-3 sm:p-4 xl:col-span-2">
          <h3 id="demo-alerts-heading" className="text-sm font-semibold text-foreground">Alerts</h3>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            <li className="flex gap-2 rounded-control border border-primary/30 bg-primary-subtle px-3 py-2.5 text-xs leading-5 text-foreground">
              <Info aria-hidden="true" size={15} className="mt-0.5 shrink-0" />
              Informational message
            </li>
            <li className="flex gap-2 rounded-control border border-green-300 bg-green-50 px-3 py-2.5 text-xs leading-5 text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200">
              <CheckCircle2 aria-hidden="true" size={15} className="mt-0.5 shrink-0" />
              Success confirmation
            </li>
            <li className="flex gap-2 rounded-control border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <TriangleAlert aria-hidden="true" size={15} className="mt-0.5 shrink-0" />
              Review required
            </li>
            <li className="flex gap-2 rounded-control border border-red-300 bg-red-50 px-3 py-2.5 text-xs leading-5 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
              <TriangleAlert aria-hidden="true" size={15} className="mt-0.5 shrink-0" />
              Example error message
            </li>
          </ul>
        </section>
      </div>
    </DesignSystemSection>
  )
}
