import { CircleDashed, FileQuestion, PackageCheck } from 'lucide-react'
import type {
  GenerationConfigurationState,
  GenerationStatus,
} from '../../types/figmaGeneration'

interface GenerationOutputProps {
  status: GenerationStatus
  configuration: GenerationConfigurationState
  durationMs: number | null
}

function countOutput(status: GenerationStatus, count: number) {
  if (status === 'completed') {
    return `${count} (preview)`
  }
  if (status === 'failed' || status === 'cancelled') {
    return '0 · no output created'
  }
  return status === 'running' ? 'In progress · preview' : 'Not run'
}

function formatDuration(durationMs: number | null) {
  if (durationMs === null) {
    return 'Not run'
  }
  return `${(durationMs / 1000).toFixed(1)} s (preview)`
}

function getNextStep(status: GenerationStatus) {
  if (status === 'completed') {
    return 'Preview complete. Build the real file with the PixelPilot Import plugin (steps on the Figma page).'
  }
  if (status === 'failed') {
    return 'The preview stopped at a failure step. Retry or reset, or run the real import via the Figma plugin.'
  }
  if (status === 'cancelled') {
    return 'The demo was cancelled. No Figma file or design output was created.'
  }
  if (status === 'running') {
    return 'The local workflow simulation is still running.'
  }
  return 'No generation has started. Configure demo frames and start the simulation.'
}

export function GenerationOutput({
  status,
  configuration,
  durationMs,
}: GenerationOutputProps) {
  const isComplete = status === 'completed'
  const frames = configuration.frames.length * configuration.themes.length * configuration.pages.length
  const components = configuration.generateComponents ? configuration.pages.length * 4 : 0
  const outputItems = [
    {
      label: 'Generated frame count',
      value: countOutput(status, frames),
    },
    {
      label: 'Selected page count',
      value: `${configuration.pages.length} selected`,
    },
    {
      label: 'Component count',
      value: isComplete ? `${components} (preview)` : status === 'running' ? 'In progress · preview' : 'Not run',
    },
    {
      label: 'Generation duration',
      value: formatDuration(durationMs),
    },
  ]

  return (
    <section
      aria-labelledby="generation-output-heading"
      className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5"
    >
      <header className="mb-4">
        <h2 id="generation-output-heading" className="text-base font-semibold text-foreground">
          Generation Output
        </h2>
        <p className="mt-1 text-xs leading-5 text-muted">
          Output counts and duration are local demo values, not generated Figma content.
        </p>
      </header>

      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {outputItems.map((item) => (
          <div key={item.label} className="min-w-0 rounded-control border border-border bg-canvas p-3">
            <dt className="text-xs text-muted">{item.label}</dt>
            <dd className="mt-1 break-words text-sm font-semibold text-foreground">{item.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="flex min-w-0 items-start gap-3 rounded-control border border-border bg-canvas p-3">
          <FileQuestion aria-hidden="true" size={17} className="mt-0.5 shrink-0 text-muted" />
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-foreground">Figma file URL</h3>
            <p className="mt-1 break-words text-xs leading-5 text-muted">
              Not tracked here — the PixelPilot Import plugin builds the file directly in Figma.
            </p>
          </div>
        </div>
        <div className="flex min-w-0 items-start gap-3 rounded-control border border-border bg-primary-subtle p-3">
          {status === 'completed'
            ? <PackageCheck aria-hidden="true" size={17} className="mt-0.5 shrink-0 text-primary" />
            : <CircleDashed aria-hidden="true" size={17} className="mt-0.5 shrink-0 text-primary" />}
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-foreground">Next-step status</h3>
            <p className="mt-1 break-words text-xs leading-5 text-muted">{getNextStep(status)}</p>
          </div>
        </div>
      </div>
    </section>
  )
}
