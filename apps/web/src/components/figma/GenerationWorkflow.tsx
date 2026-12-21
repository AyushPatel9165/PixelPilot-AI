import {
  CheckCircle2,
  CircleDashed,
  CircleX,
  LoaderCircle,
  ListChecks,
} from 'lucide-react'
import type {
  GenerationConfigurationState,
  GenerationStageState,
  GenerationStatus,
} from '../../types/figmaGeneration'

interface GenerationWorkflowProps {
  status: GenerationStatus
  stages: GenerationStageState[]
  configuration: GenerationConfigurationState
}

function stageStatusLabel(status: GenerationStageState['status']) {
  switch (status) {
    case 'running':
      return 'Running'
    case 'completed':
      return 'Completed'
    case 'failed':
      return 'Failed'
    default:
      return 'Not Started'
  }
}

function StageStatusIcon({ status }: { status: GenerationStageState['status'] }) {
  if (status === 'running') {
    return <LoaderCircle aria-hidden="true" size={17} className="animate-spin text-primary" />
  }
  if (status === 'completed') {
    return <CheckCircle2 aria-hidden="true" size={17} className="text-success" />
  }
  if (status === 'failed') {
    return <CircleX aria-hidden="true" size={17} className="text-red-600 dark:text-red-300" />
  }
  return <CircleDashed aria-hidden="true" size={17} className="text-muted" />
}

function stageDetails(stage: GenerationStageState, configuration: GenerationConfigurationState) {
  if (stage.id === 'create-components' && !configuration.generateComponents) {
    return 'Skipped in this demo because component generation is disabled.'
  }
  if (stage.id === 'apply-auto-layout' && !configuration.autoLayout) {
    return 'Skipped in this demo because Auto Layout is disabled.'
  }
  if (stage.id === 'generate-responsive-frames' && !configuration.responsiveLayout) {
    return 'Skipped in this demo because responsive layouts are disabled.'
  }
  if (stage.status === 'failed') {
    return 'A simulated failure was selected for this preview.'
  }
  return stage.description
}

function generationStatusLabel(status: GenerationStatus) {
  switch (status) {
    case 'running':
      return 'SIMULATED GENERATION RUNNING'
    case 'completed':
      return 'SIMULATED GENERATION COMPLETED'
    case 'failed':
      return 'SIMULATED GENERATION FAILED'
    case 'cancelled':
      return 'SIMULATED GENERATION CANCELLED'
    default:
      return 'GENERATION NOT STARTED'
  }
}

export function GenerationWorkflow({
  status,
  stages,
  configuration,
}: GenerationWorkflowProps) {
  const completedCount = stages.filter((stage) => stage.status === 'completed').length
  const runningCount = stages.some((stage) => stage.status === 'running') ? 0.5 : 0
  const progress = status === 'completed'
    ? 100
    : Math.round(((completedCount + runningCount) / stages.length) * 100)

  return (
    <section
      aria-labelledby="generation-workflow-heading"
      className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5"
    >
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="generation-workflow-heading" className="text-base font-semibold text-foreground">
            Generation Workflow
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted">
            Seven sequential stages shown as a frontend-only simulation.
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-primary-subtle px-2.5 py-1 text-[10px] font-bold tracking-wide text-foreground">
          <ListChecks aria-hidden="true" size={13} />
          {generationStatusLabel(status)}
        </span>
      </header>

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted">
          <span>Simulated progress</span>
          <span>{progress}% · {completedCount}/{stages.length} completed</span>
        </div>
        <div
          role="progressbar"
          aria-label="Simulated Figma generation progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          className="h-2 overflow-hidden rounded-full bg-canvas"
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <ol className="mt-5 space-y-2">
        {stages.map((stage, index) => (
          <li
            key={stage.id}
            className={`flex min-w-0 items-start gap-3 rounded-control border px-3 py-3 ${
              stage.status === 'running'
                ? 'border-primary/40 bg-primary-subtle'
                : stage.status === 'failed'
                  ? 'border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/30'
                  : 'border-border bg-canvas'
            }`}
          >
            <span className="mt-0.5 shrink-0">
              <StageStatusIcon status={stage.status} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="break-words text-sm font-medium text-foreground">
                  <span className="mr-2 font-mono text-xs text-muted">{String(index + 1).padStart(2, '0')}</span>
                  {stage.label}
                </h3>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  stage.status === 'completed'
                    ? 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200'
                    : stage.status === 'failed'
                      ? 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200'
                      : stage.status === 'running'
                        ? 'bg-primary text-white dark:text-[#192233]'
                        : 'bg-surface text-muted'
                }`}>
                  {stageStatusLabel(stage.status)}
                </span>
              </div>
              <p className="mt-1 break-words text-xs leading-5 text-muted">
                {stageDetails(stage, configuration)}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
