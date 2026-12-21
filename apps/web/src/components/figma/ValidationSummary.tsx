import { CheckCircle2, CircleAlert, CircleHelp } from 'lucide-react'
import type {
  GenerationConfigurationState,
  GenerationStatus,
  GenerationValidationResult,
  ValidationResultStatus,
} from '../../types/figmaGeneration'

interface ValidationSummaryProps {
  status: GenerationStatus
  configuration: GenerationConfigurationState
}

function resultIcon(status: ValidationResultStatus) {
  if (status === 'PASS') {
    return <CheckCircle2 aria-hidden="true" size={16} className="text-success" />
  }
  if (status === 'FAIL') {
    return <CircleAlert aria-hidden="true" size={16} className="text-red-600 dark:text-red-300" />
  }
  return <CircleHelp aria-hidden="true" size={16} className="text-muted" />
}

function getResults(
  status: GenerationStatus,
  configuration: GenerationConfigurationState,
): GenerationValidationResult[] {
  const completed = status === 'completed'
  const unverifiedDetail = status === 'failed'
    ? 'The preview run stopped before a checklist result was produced.'
    : 'Not verified; no actual Figma file or nodes are available.'

  const result = (
    id: string,
    label: string,
    value: ValidationResultStatus,
    detail: string,
  ): GenerationValidationResult => ({ id, label, status: value, detail })

  if (!completed) {
    return [
      result('layout', 'Layout consistency', 'NOT VERIFIED', unverifiedDetail),
      result('responsive', 'Responsive coverage', 'NOT VERIFIED', unverifiedDetail),
      result('typography', 'Typography consistency', 'NOT VERIFIED', unverifiedDetail),
      result('color', 'Color token consistency', 'NOT VERIFIED', unverifiedDetail),
      result('auto-layout', 'Auto Layout coverage', 'NOT VERIFIED', unverifiedDetail),
      result('components', 'Component consistency', 'NOT VERIFIED', unverifiedDetail),
    ]
  }

  const demoDetail = 'Preview checklist result only — the real import builds editable Figma nodes via the plugin.'
  return [
    result('layout', 'Layout consistency', 'PASS', demoDetail),
    result(
      'responsive',
      'Responsive coverage',
      configuration.responsiveLayout && configuration.frames.length >= 2 ? 'PASS' : 'FAIL',
      configuration.responsiveLayout && configuration.frames.length >= 2
        ? demoDetail
        : 'Demo check requires responsive layouts and at least two selected frame sizes.',
    ),
    result('typography', 'Typography consistency', 'PASS', demoDetail),
    result('color', 'Color token consistency', 'PASS', demoDetail),
    result(
      'auto-layout',
      'Auto Layout coverage',
      configuration.autoLayout ? 'PASS' : 'FAIL',
      configuration.autoLayout ? demoDetail : 'Auto Layout was disabled in the demo configuration.',
    ),
    result(
      'components',
      'Component consistency',
      configuration.generateComponents ? 'PASS' : 'FAIL',
      configuration.generateComponents
        ? demoDetail
        : 'Component generation was disabled in the demo configuration.',
    ),
  ]
}

function resultTone(status: ValidationResultStatus) {
  if (status === 'PASS') {
    return 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200'
  }
  if (status === 'FAIL') {
    return 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200'
  }
  return 'bg-canvas text-muted'
}

export function ValidationSummary({ status, configuration }: ValidationSummaryProps) {
  const results = getResults(status, configuration)

  return (
    <section
      aria-labelledby="validation-summary-heading"
      className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5"
    >
      <header className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="validation-summary-heading" className="text-base font-semibold text-foreground">
            Validation Summary
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted">
            PASS/FAIL values appear only after the preview workflow completes.
          </p>
        </div>
        <span className="w-fit rounded-full bg-primary-subtle px-2.5 py-1 text-[10px] font-bold tracking-wide text-foreground">
          DEMO CHECKLIST
        </span>
      </header>

      <ul className="grid gap-2 md:grid-cols-2">
        {results.map((item) => (
          <li key={item.id} className="flex min-w-0 items-start gap-3 rounded-control border border-border bg-canvas p-3">
            <span className="mt-0.5 shrink-0">{resultIcon(item.status)}</span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="break-words text-sm font-medium text-foreground">{item.label}</h3>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${resultTone(item.status)}`}>
                  {item.status}
                </span>
              </div>
              <p className="mt-1 break-words text-xs leading-5 text-muted">{item.detail}</p>
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-4 border-t border-border pt-3 text-xs leading-5 text-muted">
        These checklist results are a frontend preview of the plugin flow. Run the PixelPilot Import plugin in the Figma desktop app to build the real, editable frames.
      </p>
    </section>
  )
}
