import { useCallback, useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { updateProject } from '../api/projects'
import { getFigmaConnection, verifyFigmaFile, type ApiFigmaConnection, type ApiFigmaVerifyResult } from '../api/figma'
import { toApiError } from '../api/client'
import { isValidFigmaUrl } from '../utils/projectValidation'
import { toProjectWorkspace } from '../utils/projectApiAdapter'
import { FramePreview } from '../components/figma/FramePreview'
import { GenerationConfiguration } from '../components/figma/GenerationConfiguration'
import { GenerationControls } from '../components/figma/GenerationControls'
import { GenerationOutput } from '../components/figma/GenerationOutput'
import { GenerationWorkflow } from '../components/figma/GenerationWorkflow'
import { ValidationSummary } from '../components/figma/ValidationSummary'
import { FigmaPayloadPanels } from '../components/figma/FigmaPayloadPanels'
import { ProjectSummaryCard } from '../components/analysis/ProjectSummaryCard'
import { CheckCircle2, Copy, Link2, Plug, RefreshCw, Unplug } from 'lucide-react'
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
  const [apiConnection, setApiConnection] = useState<ApiFigmaConnection | null>(null)
  const [connectionLoading, setConnectionLoading] = useState(true)
  const [connectionError, setConnectionError] = useState('')
  const [verifyResult, setVerifyResult] = useState<ApiFigmaVerifyResult | null>(null)
  const [verifyBusy, setVerifyBusy] = useState(false)
  const [verifyError, setVerifyError] = useState('')
  const [copied, setCopied] = useState(false)
  const payloadUrl = `${window.location.origin.replace(/:\/\d+$/, ':8000')}/api/v1/projects/${project.id}/figma/payload`
  const copyPayloadUrl = async () => {
    try {
      await navigator.clipboard.writeText(payloadUrl)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      /* clipboard denied — the input is selectable */
    }
  }

  const loadConnection = useCallback(async () => {
    setConnectionLoading(true)
    try {
      const status = await getFigmaConnection()
      setApiConnection(status)
      setConnectionError('')
    } catch (error) {
      setConnectionError(toApiError(error).message)
    } finally {
      setConnectionLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadConnection()
  }, [loadConnection])

  async function handleVerifyFile() {
    setVerifyBusy(true)
    setVerifyError('')
    setVerifyResult(null)
    try {
      const result = await verifyFigmaFile(project.id)
      setVerifyResult(result)
      setFigmaConnectionStatus('connected')
      if (result.version) {
        setFigmaVersion(result.version)
      }
    } catch (error) {
      setVerifyError(toApiError(error).message)
    } finally {
      setVerifyBusy(false)
    }
  }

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
    setControlFeedback('Workflow preview started. Build the real file with the PixelPilot Import plugin — steps are on this page.')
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
          GENERATION PIPELINE
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Figma Generation Workspace
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          Inspect editable design output and responsive frames.
        </p>
      </header>

      <section
        aria-labelledby="figma-connection-heading"
        className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary-subtle text-primary">
              <Plug aria-hidden="true" size={17} />
            </span>
            <div>
              <h2 id="figma-connection-heading" className="text-base font-semibold text-foreground">
                Figma API connection
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted">
                Server-side token (FIGMA_API_TOKEN) verified against the Figma
                API. The token never reaches this page.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {connectionLoading ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-canvas px-2.5 py-1 text-[10px] font-bold tracking-wide text-muted">
                <RefreshCw aria-hidden="true" size={11} className="animate-spin" />
                CHECKING
              </span>
            ) : apiConnection?.configured ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-green-300 bg-green-50 px-2.5 py-1 text-[10px] font-bold tracking-wide text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200">
                <CheckCircle2 aria-hidden="true" size={11} />
                CONNECTED{apiConnection.handle ? ` · @${apiConnection.handle}` : ''}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-canvas px-2.5 py-1 text-[10px] font-bold tracking-wide text-muted">
                <Unplug aria-hidden="true" size={11} />
                NOT CONFIGURED
              </span>
            )}
            <button
              type="button"
              onClick={() => void loadConnection()}
              disabled={connectionLoading}
              aria-label="Refresh Figma connection status"
              className="grid size-8 place-items-center rounded-control border border-border text-muted hover:bg-canvas hover:text-foreground disabled:opacity-50"
            >
              <RefreshCw aria-hidden="true" size={14} />
            </button>
          </div>
        </div>

        {connectionError && (
          <p role="alert" className="mt-3 rounded-control border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            {connectionError}
          </p>
        )}

        {!connectionLoading && apiConnection && !apiConnection.configured && (
          <p className="mt-3 rounded-control border border-border bg-canvas px-3 py-2 text-xs leading-5 text-muted">
            Add <code className="font-mono font-semibold text-foreground">FIGMA_API_TOKEN=figd_…</code>{' '}
            to <code className="font-mono font-semibold text-foreground">apps/api/.env</code> and
            restart the API to enable live file verification.
          </p>
        )}
      </section>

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
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void saveFigmaSource()}
            className="min-h-10 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover dark:text-[#192233]"
          >
            Save Figma source
          </button>
          <button
            type="button"
            onClick={() => void handleVerifyFile()}
            disabled={verifyBusy || !figmaUrl.trim()}
            className="inline-flex min-h-10 items-center gap-2 rounded-control border border-border bg-canvas px-4 py-2 text-sm font-semibold text-foreground hover:bg-surface disabled:opacity-50"
          >
            <Link2 aria-hidden="true" size={15} />
            {verifyBusy ? 'Verifying…' : 'Verify file (live)'}
          </button>
        </div>

        {verifyError && (
          <p role="alert" className="mt-3 rounded-control border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            {verifyError}
          </p>
        )}

        {verifyResult && (
          <div className="mt-3 rounded-control border border-green-300 bg-green-50 px-3 py-2.5 text-xs leading-5 text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200">
            <p className="font-semibold">
              Verified: {verifyResult.file_name ?? verifyResult.file_key}
            </p>
            <p className="mt-0.5">
              Version {verifyResult.version ?? '—'}
              {verifyResult.last_modified &&
                ` · last modified ${new Date(verifyResult.last_modified).toLocaleString()}`}
              {verifyResult.role && ` · your role: ${verifyResult.role}`}
            </p>
          </div>
        )}
      </section>

      <section aria-labelledby="figma-generate-heading" className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
        <h2 id="figma-generate-heading" className="text-base font-semibold text-foreground">
          Generate in Figma — real import
        </h2>
        <p className="mt-1 text-xs leading-5 text-muted">
          Figma's REST API is read-only, so real file generation runs through the
          bundled dev plugin: it fetches this project's payload and builds editable
          frames (headings, copy, buttons, colour swatches, type specimen) on a new
          page in your file.
        </p>

        <label className="mt-3 block text-xs font-medium text-foreground">
          Payload endpoint for this project
          <div className="mt-1.5 flex flex-wrap gap-2">
            <input
              type="text"
              readOnly
              value={payloadUrl}
              onFocus={(event) => event.currentTarget.select()}
              className="min-w-0 flex-1 rounded-control border border-border bg-canvas px-3 py-2 font-mono text-xs text-foreground"
            />
            <button
              type="button"
              onClick={() => void copyPayloadUrl()}
              className="inline-flex min-h-10 items-center gap-2 rounded-control border border-border bg-canvas px-4 text-sm font-semibold text-foreground hover:bg-surface"
            >
              <Copy aria-hidden="true" size={15} />
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </label>

        <ol className="mt-4 space-y-2 text-xs leading-5 text-muted">
          <li>
            <span className="font-semibold text-foreground">1. One-time setup —</span> in the Figma desktop app run
            <span className="font-mono text-foreground"> Plugins → Development → Import plugin from manifest…</span>{' '}
            and pick <span className="font-mono text-foreground">figma-plugin/manifest.json</span> from this repo.
          </li>
          <li>
            <span className="font-semibold text-foreground">2. Run the pipeline</span> on the Overview page (or generate
            analysis + design system) so this project has a manifest.
          </li>
          <li>
            <span className="font-semibold text-foreground">3. In Figma —</span> run
            <span className="font-mono text-foreground"> Plugins → Development → PixelPilot Import</span>, paste this
            project's ID, and click <span className="font-semibold text-foreground">Fetch &amp; build frames</span>.
          </li>
        </ol>
        <p className="mt-3 text-[10px] font-bold tracking-wide text-muted">
          FULL STEPS: figma-plugin/README.md · The workflow below is a UI preview of that plugin flow.
        </p>
      </section>

      <FigmaPayloadPanels projectId={project.id} figmaFileUrl={project.figmaFileUrl} />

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
