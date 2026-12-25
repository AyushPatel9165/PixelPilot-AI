import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Circle,
  Download,
  ExternalLink,
  LoaderCircle,
  Play,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react'
import { apiFileUrl } from '../api/client'
import {
  getDesignValidation,
  runAgent,
  type AgentRun,
  type DesignValidation,
} from '../api/agents'
import { getLatestPipeline } from '../api/pipeline'
import { ValidationTable } from '../components/validation/ValidationTable'
import type {
  ApiPipelineRun,
  ApiPipelineStage,
  PipelineStageName,
} from '../types/pipeline'

const STAGES: { key: PipelineStageName; label: string; desc: string }[] = [
  {
    key: 'analysis',
    label: 'Website Analysis',
    desc: 'Structure, colours and typography from the live page',
  },
  {
    key: 'design-system',
    label: 'Design System',
    desc: 'Tokens, components and the Figma payload',
  },
  {
    key: 'code',
    label: 'Code Generation',
    desc: 'React source files for every section',
  },
  {
    key: 'qa',
    label: 'Validation & QA',
    desc: 'Real-browser checks with automatic fixes',
  },
]

const EXAMPLES = ['stripe', 'https://example.com', 'github.com']

type Phase = 'idle' | 'starting' | 'running' | 'done' | 'failed'

function stageVisual(status: ApiPipelineStage['status'] | 'idle') {
  switch (status) {
    case 'completed':
      return (
        <CheckCircle2
          aria-hidden="true"
          size={18}
          className="shrink-0 text-green-600 dark:text-green-400"
        />
      )
    case 'running':
      return (
        <LoaderCircle
          aria-hidden="true"
          size={18}
          className="shrink-0 animate-spin text-primary"
        />
      )
    case 'failed':
      return (
        <XCircle
          aria-hidden="true"
          size={18}
          className="shrink-0 text-red-600 dark:text-red-400"
        />
      )
    case 'skipped':
      return (
        <Circle
          aria-hidden="true"
          size={18}
          className="shrink-0 text-muted opacity-50"
        />
      )
    default:
      return (
        <Circle
          aria-hidden="true"
          size={18}
          className="shrink-0 text-muted"
        />
      )
  }
}

function formatSourceType(sourceType?: string | null): string {
  switch (sourceType) {
    case 'github_profile':
      return 'GitHub profile'
    case 'github_repository':
      return 'GitHub repository'
    case 'github_organization':
      return 'GitHub organization'
    case 'unsupported':
      return 'Unsupported / inaccessible'
    default:
      return 'Website'
  }
}

export function AgentPage() {
  const [reference, setReference] = useState('')
  const [phase, setPhase] = useState<Phase>('idle')
  const [run, setRun] = useState<AgentRun | null>(null)
  const [pipeline, setPipeline] = useState<ApiPipelineRun | null>(null)
  const [validation, setValidation] = useState<DesignValidation | null>(null)
  const [error, setError] = useState<string | null>(null)
  const pollRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (pollRef.current !== null) window.clearInterval(pollRef.current)
    }
  }, [])

  async function handleRun(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = reference.trim()
    if (!trimmed || phase === 'starting' || phase === 'running') return
    setError(null)
    setValidation(null)
    setPipeline(null)
    setRun(null)
    setPhase('starting')
    try {
      const result = await runAgent(trimmed)
      setRun(result)
      setPhase('running')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'The agent could not start. Check the reference and try again.',
      )
      setPhase('idle')
    }
  }

  useEffect(() => {
    if (phase !== 'running' || !run) return
    let cancelled = false

    async function tick() {
      try {
        const latest = await getLatestPipeline(run!.project_id)
        if (cancelled || !latest) return
        setPipeline(latest)
        if (latest.status === 'completed') {
          const report = await getDesignValidation(run!.project_id)
          if (cancelled) return
          setValidation(report)
          setPhase('done')
        } else if (latest.status === 'failed') {
          if (latest.error_code === 'DeliveryValidationFailed') {
            try {
              const report = await getDesignValidation(run!.project_id)
              if (!cancelled) setValidation(report)
            } catch {
              // Fall back to pipeline error_message alone if validation cannot be loaded.
            }
          }
          if (cancelled) return
          setError(
            latest.error_message ??
              `Pipeline failed during ${
                STAGES.find((stage) => stage.key === latest.stage)?.label ??
                latest.stage
              }.`,
          )
          setPhase('failed')
        }
      } catch {
        // Transient poll failure — next tick retries.
      }
    }

    void tick()
    pollRef.current = window.setInterval(() => {
      void tick()
    }, 2500)
    return () => {
      cancelled = true
      if (pollRef.current !== null) {
        window.clearInterval(pollRef.current)
        pollRef.current = null
      }
    }
  }, [phase, run])

  function reset() {
    setPhase('idle')
    setRun(null)
    setPipeline(null)
    setValidation(null)
    setError(null)
  }

  const busy = phase === 'starting' || phase === 'running'
  const currentStage = pipeline?.stage ?? null
  const stageStatus = (key: PipelineStageName) =>
    pipeline?.stages.find((entry) => entry.stage === key)?.status ?? 'idle'

  const sourceType =
    validation?.source_classification?.source_type ?? run?.source_type ?? null
  const sourceIdentity =
    validation?.source_classification?.identity ?? run?.source_identity ?? null
  const canonicalUrl =
    validation?.source_classification?.canonical_url ??
    run?.canonical_url ??
    run?.website_url ??
    null
  const sourceNote =
    validation?.source_classification?.note ?? run?.source_note ?? null

  const codeCheck = validation?.checks.find(
    (check) => check.id === 'code_generated',
  )
  const codeGeneratedOk = codeCheck ? codeCheck.status !== 'failed' : false
  const canDownloadBundle =
    validation !== null && validation.status !== 'failed' && codeGeneratedOk

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* ── Hero + input ── */}
      <section className="rounded-card border border-border bg-surface p-6 shadow-card sm:p-7">
        <div className="mb-1.5 flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-control bg-primary-subtle text-primary">
            <Sparkles aria-hidden="true" size={18} />
          </span>
          <div>
            <h1 className="text-lg font-semibold text-foreground">AI Agent</h1>
            <p className="text-sm text-muted">
              One input → website analysis → Figma payload → code → QA.
            </p>
          </div>
        </div>

        <form onSubmit={handleRun} className="mt-5">
          <label
            htmlFor="agent-reference"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Website name or reference URL
          </label>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              id="agent-reference"
              type="text"
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              placeholder="stripe · github.com · https://example.com"
              disabled={busy}
              autoComplete="off"
              className="h-11 flex-1 rounded-control border border-border bg-canvas px-3.5 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={busy || !reference.trim()}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-control bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover focus:outline-none focus:ring-2 focus:ring-primary/30 focus:ring-offset-2 focus:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-60 dark:text-[#192233]"
            >
              {phase === 'starting' ? (
                <>
                  <LoaderCircle
                    aria-hidden="true"
                    size={16}
                    className="animate-spin"
                  />
                  Resolving…
                </>
              ) : (
                <>
                  <Play aria-hidden="true" size={15} />
                  Run agent
                </>
              )}
            </button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted">Try:</span>
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setReference(example)}
                disabled={busy}
                className="rounded-full border border-border bg-canvas px-2.5 py-1 text-xs text-muted transition-colors hover:border-primary hover:text-foreground disabled:opacity-50"
              >
                {example}
              </button>
            ))}
          </div>
        </form>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-control border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
          >
            <AlertCircle aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* ── Pipeline progress ── */}
      {(phase === 'running' || phase === 'starting') && run && (
        <section
          aria-label="Agent progress"
          className="rounded-card border border-border bg-surface p-6 shadow-card"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <LoaderCircle
                  aria-hidden="true"
                  size={15}
                  className="animate-spin text-primary"
                />
                Agent working on “{run.name}”
              </p>
              <p className="mt-0.5 text-xs text-muted">
                Resolved website:{' '}
                <a
                  href={canonicalUrl ?? run.website_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  {canonicalUrl ?? run.website_url}
                  <ExternalLink aria-hidden="true" size={11} />
                </a>
              </p>
              <p className="mt-1 text-xs text-muted">
                Source type: {formatSourceType(sourceType)}
                {sourceIdentity ? ` · ${sourceIdentity}` : ''}
              </p>
              {sourceNote && (
                <p className="mt-0.5 text-xs text-muted">{sourceNote}</p>
              )}
            </div>
            <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary-subtle px-3 py-1 text-[11px] font-semibold text-primary">
              {run.mode.replace('_', ' ')}
            </span>
          </div>

          <ol className="space-y-1">
            {STAGES.map((stage) => {
              const status = stageStatus(stage.key)
              const active = currentStage === stage.key && status !== 'completed'
              return (
                <li
                  key={stage.key}
                  className={`flex items-start gap-3 rounded-control px-3 py-2.5 transition-colors ${
                    active ? 'bg-primary-subtle/60' : ''
                  }`}
                >
                  {stageVisual(status)}
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium ${
                        status === 'completed'
                          ? 'text-foreground'
                          : active
                            ? 'text-primary'
                            : 'text-muted'
                      }`}
                    >
                      {stage.label}
                    </p>
                    <p className="text-xs text-muted">{stage.desc}</p>
                  </div>
                  <span className="shrink-0 text-[11px] capitalize text-muted">
                    {status === 'idle' ? 'pending' : status}
                  </span>
                </li>
              )
            })}
          </ol>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <Link
              to={`/projects/${run.project_id}`}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              Open project workspace
              <ArrowRight aria-hidden="true" size={14} />
            </Link>
            <span className="text-xs text-muted">
              Polling live status every 2.5s
            </span>
          </div>
        </section>
      )}

      {/* ── Failed run ── */}
      {phase === 'failed' && run && (
        <>
          <section className="rounded-card border border-border bg-surface p-6 shadow-card">
            <div className="flex items-start gap-3">
              <XCircle
                aria-hidden="true"
                size={20}
                className="mt-0.5 shrink-0 text-red-600 dark:text-red-400"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-red-900 dark:text-red-200">
                  {validation
                    ? `Delivery FAILED for “${run.name}”`
                    : 'The run stopped before delivery'}
                </p>
                <p className="mt-1 text-xs text-muted">
                  Resolved website: {canonicalUrl ?? run.website_url} ·{' '}
                  {formatSourceType(sourceType)}
                  {sourceIdentity ? ` (${sourceIdentity})` : ''} · mode{' '}
                  {run.mode.replace('_', ' ')}
                </p>
                {sourceNote && (
                  <p className="mt-0.5 text-xs text-muted">{sourceNote}</p>
                )}
                <p className="mt-2 text-sm text-muted">
                  {error ?? 'The pipeline reported a failure.'} Partial results
                  stay in the project for inspection.
                </p>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled
                    title="Bundle download is disabled while delivery validation is failing."
                    className="inline-flex h-9 cursor-not-allowed items-center gap-1.5 rounded-control border border-border bg-canvas px-4 text-sm font-semibold text-muted opacity-70"
                  >
                    <Download aria-hidden="true" size={14} />
                    Bundle unavailable
                  </button>
                  <button
                    type="button"
                    onClick={reset}
                    className="inline-flex h-9 items-center gap-1.5 rounded-control bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover dark:text-[#192233]"
                  >
                    <RotateCcw aria-hidden="true" size={14} />
                    Try again
                  </button>
                  <Link
                    to={`/projects/${run.project_id}`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-canvas"
                  >
                    Open project
                  </Link>
                </div>
              </div>
            </div>
          </section>

          {validation && <ValidationTable report={validation} />}
        </>
      )}

      {/* ── Delivery report ── */}
      {phase === 'done' && run && validation && (
        <>
          <section className="rounded-card border border-border bg-surface p-6 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p
                  className={`flex items-center gap-2 text-sm font-semibold ${
                    validation.status === 'passed'
                      ? 'text-green-900 dark:text-green-200'
                      : validation.status === 'completed_with_warnings'
                        ? 'text-amber-900 dark:text-amber-200'
                        : 'text-red-900 dark:text-red-200'
                  }`}
                >
                  {validation.status === 'passed' ? (
                    <CheckCircle2
                      aria-hidden="true"
                      size={16}
                      className="text-green-600 dark:text-green-400"
                    />
                  ) : validation.status === 'completed_with_warnings' ? (
                    <AlertTriangle
                      aria-hidden="true"
                      size={16}
                      className="text-amber-600 dark:text-amber-400"
                    />
                  ) : (
                    <XCircle
                      aria-hidden="true"
                      size={16}
                      className="text-red-600 dark:text-red-400"
                    />
                  )}
                  {validation.status === 'passed'
                    ? `Delivery passed for “${run.name}”`
                    : validation.status === 'completed_with_warnings'
                      ? `Completed with warnings for “${run.name}”`
                      : `Delivery FAILED for “${run.name}”`}
                </p>
                <p className="mt-1 text-xs text-muted">
                  Resolved website: {canonicalUrl ?? run.website_url} ·{' '}
                  {formatSourceType(sourceType)}
                  {sourceIdentity ? ` (${sourceIdentity})` : ''} · mode{' '}
                  {run.mode.replace('_', ' ')}
                </p>
                {sourceNote && (
                  <p className="mt-0.5 text-xs text-muted">{sourceNote}</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2.5">
                {canDownloadBundle ? (
                  <a
                    href={apiFileUrl(
                      `/api/v1/projects/${run.project_id}/export/agent.zip`,
                    )}
                    className="inline-flex h-9 items-center gap-1.5 rounded-control bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover dark:text-[#192233]"
                  >
                    <Download aria-hidden="true" size={14} />
                    Download bundle
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    title="Bundle download is disabled while required delivery checks are failing."
                    className="inline-flex h-9 cursor-not-allowed items-center gap-1.5 rounded-control border border-border bg-canvas px-4 text-sm font-semibold text-muted opacity-70"
                  >
                    <Download aria-hidden="true" size={14} />
                    Bundle unavailable
                  </button>
                )}
                <Link
                  to={`/projects/${run.project_id}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-canvas"
                >
                  Open project
                </Link>
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-canvas"
                >
                  <RotateCcw aria-hidden="true" size={14} />
                  Run again
                </button>
              </div>
            </div>
          </section>

          <ValidationTable report={validation} />
        </>
      )}

      {/* ── Idle explainer ── */}
      {phase === 'idle' && !error && (
        <section className="rounded-card border border-border bg-surface p-6 shadow-card">
          <p className="mb-4 text-sm font-medium text-foreground">
            What the agent does automatically
          </p>
          <ol className="space-y-3">
            {STAGES.map((stage, index) => (
              <li key={stage.key} className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-canvas text-[11px] font-semibold text-muted">
                  {index + 1}
                </span>
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {stage.label}
                  </p>
                  <p className="text-xs text-muted">{stage.desc}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-4 border-t border-border pt-4 text-xs leading-relaxed text-muted">
            The result is a validated delivery: generated code, a
            plugin-ready Figma payload and a pass/fail checklist — every
            check traces to a real artifact, never a placeholder.
          </p>
        </section>
      )}
    </div>
  )
}

export default AgentPage
