import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { updateProject } from '../api/projects'
import { toApiError } from '../api/client'
import { isValidFigmaUrl } from '../utils/projectValidation'
import { toProjectWorkspace } from '../utils/projectApiAdapter'
import { FramePreview } from '../components/figma/FramePreview'
import { GenerationConfiguration } from '../components/figma/GenerationConfiguration'
import { GenerationControls } from '../components/figma/GenerationControls'
import { GenerationOutput } from '../components/figma/GenerationOutput'
import { GenerationWorkflow } from '../components/figma/GenerationWorkflow'
import { ValidationSummary } from '../components/figma/ValidationSummary'
import { ProjectSummaryCard } from '../components/analysis/ProjectSummaryCard'
import {
  createInitialGenerationConfiguration,
  createInitialGenerationWorkflow,
  generationStageDefinitions,
  GENERATION_STAGE_DURATION_MS,
} from '../data/figmaGenerationDemo'
import type { ProjectWorkspace } from '../types/project'
import type {
  GenerationConfigurationState,
  GenerationStageState,
  GenerationWorkflowState,
} from '../types/figmaGeneration'

interface ConfigurationState {
  projectId: string
  value: GenerationConfigurationState
}

function getConfigurationIssues(configuration: GenerationConfigurationState) {
  const issues: string[] = []
  if (configuration.frames.length === 0) {
    issues.push('Select at least one frame size.')
  }
  if (configuration.themes.length === 0) {
    issues.push('Select at least one theme.')
  }
  if (configuration.pages.length === 0) {
    issues.push('Select at least one demo page template.')
  }
  return issues
}

function createRunningStages(): GenerationStageState[] {
  return generationStageDefinitions.map((stage, index) => ({
    ...stage,
    status: index === 0 ? 'running' : 'not-started',
  }))
}

export function ProjectFigmaPage() {
  const project = useOutletContext<ProjectWorkspace>()
  const [configurationState, setConfigurationState] = useState<ConfigurationState>(() => ({
    projectId: project.id,
    value: createInitialGenerationConfiguration(project),
  }))
  const [workflow, setWorkflow] = useState<GenerationWorkflowState>(() =>
    createInitialGenerationWorkflow(project.id),
  )
  const [controlFeedback, setControlFeedback] = useState('')
  const [controlError, setControlError] = useState('')
  const [figmaUrl, setFigmaUrl] = useState(project.figmaFileUrl ?? '')
  const [figmaNodeId, setFigmaNodeId] = useState(project.figmaNodeId ?? '')
  const [figmaPageName, setFigmaPageName] = useState(project.figmaPageName ?? '')
  const [figmaVersion, setFigmaVersion] = useState(project.figmaVersion ?? '')
  const [figmaConnectionStatus, setFigmaConnectionStatus] = useState(
    project.figmaConnectionStatus,
  )

  const configuration = configurationState.projectId === project.id
    ? configurationState.value
    : createInitialGenerationConfiguration(project)
  const currentWorkflow = workflow.projectId === project.id
    ? workflow
    : createInitialGenerationWorkflow(project.id)
  const configurationIssues = getConfigurationIssues(configuration)

  useEffect(() => {
    if (currentWorkflow.status !== 'running') {
      return
    }

    const timer = window.setTimeout(() => {
      setWorkflow((current) => {
        if (current.projectId !== project.id || current.status !== 'running') {
          return current
        }

        const activeIndex = current.stages.findIndex((stage) => stage.status === 'running')
        if (activeIndex < 0) {
          return {
            ...current,
            status: 'completed',
            durationMs: current.startedAt === null ? 0 : Date.now() - current.startedAt,
          }
        }

        const activeStage = current.stages[activeIndex]
        if (
          current.simulateValidationFailure &&
          activeStage.id === 'validate-design'
        ) {
          return {
            ...current,
            status: 'failed',
            durationMs: current.startedAt === null ? 0 : Date.now() - current.startedAt,
            stages: current.stages.map((stage, index) => (
              index === activeIndex ? { ...stage, status: 'failed' } : stage
            )),
          }
        }

        const stages = current.stages.map((stage, index) => {
          if (index === activeIndex) {
            return { ...stage, status: 'completed' as const }
          }
          if (index === activeIndex + 1) {
            return { ...stage, status: 'running' as const }
          }
          return stage
        })

        if (activeIndex === current.stages.length - 1) {
          return {
            ...current,
            status: 'completed',
            durationMs: current.startedAt === null ? 0 : Date.now() - current.startedAt,
            stages,
          }
        }

        return { ...current, stages }
      })
    }, GENERATION_STAGE_DURATION_MS)

    return () => window.clearTimeout(timer)
  }, [currentWorkflow.stages, currentWorkflow.status, project.id])

  useEffect(() => {
    setFigmaUrl(project.figmaFileUrl ?? '')
    setFigmaNodeId(project.figmaNodeId ?? '')
    setFigmaPageName(project.figmaPageName ?? '')
    setFigmaVersion(project.figmaVersion ?? '')
    setFigmaConnectionStatus(project.figmaConnectionStatus)
  }, [
    project.id,
    project.figmaFileUrl,
    project.figmaNodeId,
    project.figmaPageName,
    project.figmaVersion,
    project.figmaConnectionStatus,
  ])

  function updateConfiguration(next: GenerationConfigurationState) {
    setConfigurationState({ projectId: project.id, value: next })
    setControlError('')
    setControlFeedback('')
    setWorkflow((current) => (
      current.projectId === project.id && current.status !== 'running'
        ? createInitialGenerationWorkflow(project.id)
        : current
    ))
  }

  async function saveFigmaSource() {
    const cleanedUrl = figmaUrl.trim()
    if (cleanedUrl && !isValidFigmaUrl(cleanedUrl)) {
      setControlError(
        'Enter a valid Figma design URL such as https://www.figma.com/design/<file-key>/...',
      )
      return
    }

    try {
      const updated = await updateProject(project.id, {
        figma_file_url: cleanedUrl || null,
        figma_file_key: cleanedUrl ? undefined : null,
        figma_node_id: figmaNodeId.trim()
          ? figmaNodeId.trim().replace('-', ':')
          : null,
        figma_page_name: figmaPageName.trim() || null,
        figma_version: figmaVersion.trim() || null,
        figma_connection_status: cleanedUrl ? 'pending' : 'not_requested',
      })
      const savedProject = toProjectWorkspace(updated)
      setFigmaUrl(savedProject.figmaFileUrl ?? '')
      setFigmaNodeId(savedProject.figmaNodeId ?? '')
      setFigmaPageName(savedProject.figmaPageName ?? '')
      setFigmaVersion(savedProject.figmaVersion ?? '')
      setFigmaConnectionStatus(savedProject.figmaConnectionStatus)
      setControlError('')
      setControlFeedback(
        cleanedUrl
          ? 'Figma source saved. Live MCP metadata verification is pending.'
          : 'Figma source removed. Existing website or screenshot source fields were preserved.',
      )
    } catch (error) {
      setControlError(toApiError(error).message)
      setControlFeedback('')
    }
  }

  function startGeneration() {
    if (configurationIssues.length > 0) {
      setControlError(configurationIssues.join(' '))
      return
    }

    setWorkflow({
      projectId: project.id,
      status: 'running',
      stages: createRunningStages(),
      simulateValidationFailure: configuration.simulateValidationFailure,
      startedAt: Date.now(),
      durationMs: null,
    })
    setControlError('')
    setControlFeedback('Simulated generation started. No Figma file is being created.')
  }

  function cancelGeneration() {
    setWorkflow((current) => {
      if (current.projectId !== project.id || current.status !== 'running') {
        return current
      }

      return {
        ...current,
        status: 'cancelled',
        stages: current.stages.map((stage) => (
          stage.status === 'running' ? { ...stage, status: 'not-started' } : stage
        )),
        durationMs: current.startedAt === null ? 0 : Date.now() - current.startedAt,
      }
    })
    setControlError('')
    setControlFeedback('Demo generation cancelled. No Figma file or design output was created.')
  }

  function retryFailedGeneration() {
    const failedIndex = currentWorkflow.stages.findIndex((stage) => stage.status === 'failed')
    if (currentWorkflow.status !== 'failed' || failedIndex < 0) {
      setControlError('There is no failed demo stage to retry.')
      return
    }

    setWorkflow({
      ...currentWorkflow,
      status: 'running',
      simulateValidationFailure: false,
      startedAt: Date.now(),
      durationMs: null,
      stages: currentWorkflow.stages.map((stage, index) => {
        if (index === failedIndex) {
          return { ...stage, status: 'running' }
        }
        if (index > failedIndex) {
          return { ...stage, status: 'not-started' }
        }
        return stage
      }),
    })
    setControlError('')
    setControlFeedback('Retry started from the failed stage. Failure injection is disabled for this retry preview.')
  }

  function resetDemoWorkflow() {
    setWorkflow(createInitialGenerationWorkflow(project.id))
    setControlError('')
    setControlFeedback('Demo workflow reset. Your frame and theme selections were preserved.')
  }

  return (
    <div className="space-y-5">
      <header>
        <p className="text-xs font-semibold tracking-[0.12em] text-primary">
          PROJECT WORKFLOW / FIGMA GENERATION
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Figma Generation Workspace
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          Configure and preview a simulated generation flow for {project.name}. This page does not connect to Figma.
        </p>
      </header>

      <section
        aria-labelledby="figma-source-heading"
        className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="figma-source-heading" className="text-base font-semibold text-foreground">
              Figma source
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              Saved project source fields. MCP credentials remain server-side and are never returned to this page.
            </p>
          </div>
          <span className="rounded-full border border-border bg-canvas px-2.5 py-1 text-[10px] font-bold tracking-wide text-foreground">
            {figmaConnectionStatus.replaceAll('_', ' ').toUpperCase()}
          </span>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="text-xs font-medium text-foreground">
            Figma file URL
            <input
              type="text"
              value={figmaUrl}
              onChange={(event) => setFigmaUrl(event.target.value)}
              placeholder="https://www.figma.com/design/QpXJ0IZmRcMeEEwMex0crd/ayush"
              className="mt-1.5 w-full rounded-control border border-border bg-canvas px-3 py-2 text-sm text-foreground"
            />
          </label>
          <label className="text-xs font-medium text-foreground">
            Node ID
            <input
              type="text"
              value={figmaNodeId}
              onChange={(event) => setFigmaNodeId(event.target.value)}
              placeholder="0:1"
              className="mt-1.5 w-full rounded-control border border-border bg-canvas px-3 py-2 text-sm text-foreground"
            />
          </label>
          <label className="text-xs font-medium text-foreground">
            Page name
            <input
              type="text"
              value={figmaPageName}
              onChange={(event) => setFigmaPageName(event.target.value)}
              placeholder="Page name from Figma metadata"
              className="mt-1.5 w-full rounded-control border border-border bg-canvas px-3 py-2 text-sm text-foreground"
            />
          </label>
          <label className="text-xs font-medium text-foreground">
            File version
            <input
              type="text"
              value={figmaVersion}
              onChange={(event) => setFigmaVersion(event.target.value)}
              placeholder="Optional version identifier"
              className="mt-1.5 w-full rounded-control border border-border bg-canvas px-3 py-2 text-sm text-foreground"
            />
          </label>
        </div>

        {project.figmaFileKey && (
          <p className="mt-3 text-xs text-muted">
            Saved file key: <span className="font-mono text-foreground">{project.figmaFileKey}</span>
          </p>
        )}
        <button
          type="button"
          onClick={() => void saveFigmaSource()}
          className="mt-4 min-h-10 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover dark:text-[#192233]"
        >
          Save Figma source
        </button>
      </section>

      <div role="note" className="rounded-control border border-primary/30 bg-primary-subtle px-4 py-3">
        <p className="text-xs font-bold tracking-wide text-foreground">DEMO · SIMULATED WORKFLOW ONLY</p>
        <p className="mt-1 text-xs leading-5 text-muted">
          Stages, previews, counts, and validation are frontend demonstrations. No Figma API/MCP call is made and no editable Figma file is created.
        </p>
      </div>

      <section aria-labelledby="generation-overview-heading" className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 id="generation-overview-heading" className="text-base font-semibold text-foreground">
              Generation Overview
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              Saved project reference and preferences, alongside the current demo status.
            </p>
          </div>
          <span className="w-fit rounded-full border border-border bg-primary-subtle px-2.5 py-1 text-[10px] font-bold tracking-wide text-foreground">
            DEMO · {currentWorkflow.status.replaceAll('-', ' ').toUpperCase()}
          </span>
        </div>
        <ProjectSummaryCard project={project} />
      </section>

      <GenerationConfiguration
        configuration={configuration}
        disabled={currentWorkflow.status === 'running'}
        issues={configurationIssues}
        onChange={updateConfiguration}
      />

      <GenerationControls
        status={currentWorkflow.status}
        canStart={configurationIssues.length === 0}
        feedback={controlFeedback}
        error={controlError}
        onStart={startGeneration}
        onCancel={cancelGeneration}
        onRetry={retryFailedGeneration}
        onReset={resetDemoWorkflow}
      />

      <GenerationWorkflow
        status={currentWorkflow.status}
        stages={currentWorkflow.stages}
        configuration={configuration}
      />

      <FramePreview configuration={configuration} />

      <ValidationSummary
        status={currentWorkflow.status}
        configuration={configuration}
      />

      <GenerationOutput
        status={currentWorkflow.status}
        configuration={configuration}
        durationMs={currentWorkflow.durationMs}
      />
    </div>
  )
}
