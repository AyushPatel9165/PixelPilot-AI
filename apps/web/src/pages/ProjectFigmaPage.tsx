import { useCallback, useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Copy,
  Link2,
  Plug,
  RefreshCw,
  ShieldCheck,
  Unplug,
} from 'lucide-react'
import { listAnalyses } from '../api/analyses'
import { toApiError } from '../api/client'
import {
  getBackendPayloadUrl,
  getFigmaConnection,
  getFigmaPayload,
  getFigmaReport,
  verifyFigmaFile,
  type ApiFigmaConnection,
  type ApiFigmaGenerationReport,
  type ApiFigmaPayload,
  type ApiFigmaVerifyResult,
  type FigmaConnectionStatusKind,
} from '../api/figma'
import { getProject, updateProject } from '../api/projects'
import { FigmaPayloadPanels } from '../components/figma/FigmaPayloadPanels'
import type { ProjectWorkspace } from '../types/project'
import { toProjectWorkspace } from '../utils/projectApiAdapter'
import {
  extractFigmaFileKey,
  extractFigmaNodeId,
  isValidFigmaNodeId,
  isValidFigmaUrl,
} from '../utils/projectValidation'

function deriveConnectionStatus(
  connection: ApiFigmaConnection | null,
  error: string | null,
): FigmaConnectionStatusKind {
  if (error) {
    if (/\b(401|403)\b|rejected|invalid/i.test(error)) {
      return 'invalid_token'
    }
    return 'unreachable'
  }
  if (!connection) return 'not_configured'
  if (connection.status) return connection.status
  return connection.configured ? 'connected' : 'not_configured'
}

export function ProjectFigmaPage() {
  const outletProject = useOutletContext<ProjectWorkspace>()
  const [project, setProject] = useState<ProjectWorkspace>(outletProject)

  // Section A: REST API connection
  const [apiConnection, setApiConnection] = useState<ApiFigmaConnection | null>(null)
  const [connectionLoading, setConnectionLoading] = useState(true)
  const [connectionError, setConnectionError] = useState<string | null>(null)

  // Section B: Destination Figma file
  const [figmaUrl, setFigmaUrl] = useState(outletProject.figmaFileUrl ?? '')
  const [figmaNodeId, setFigmaNodeId] = useState(outletProject.figmaNodeId ?? '')
  const [figmaPageName, setFigmaPageName] = useState(outletProject.figmaPageName ?? '')
  const [figmaVersion, setFigmaVersion] = useState(outletProject.figmaVersion ?? '')
  const [saveBusy, setSaveBusy] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null)
  const [verifyResult, setVerifyResult] = useState<ApiFigmaVerifyResult | null>(null)
  const [verifyBusy, setVerifyBusy] = useState(false)
  const [verifyError, setVerifyError] = useState<string | null>(null)

  // Section C/D: Analysis, manifest payload readiness
  const [hasCompletedAnalysis, setHasCompletedAnalysis] = useState<boolean | null>(null)
  const [payload, setPayload] = useState<ApiFigmaPayload | null>(null)
  const [payloadLoading, setPayloadLoading] = useState(true)
  const [payloadError, setPayloadError] = useState<string | null>(null)

  // Section F: Actual Figma Desktop plugin report
  const [report, setReport] = useState<ApiFigmaGenerationReport | null>(null)
  const [reportLoading, setReportLoading] = useState(true)
  const [reportError, setReportError] = useState<string | null>(null)

  // Clipboard helpers
  const [copiedKey, setCopiedKey] = useState<'project' | 'payload' | null>(null)

  const payloadUrl = getBackendPayloadUrl(project.id)

  const copyText = async (key: 'project' | 'payload', value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey(null), 1600)
    } catch {
      /* clipboard denied — selectable inputs remain available */
    }
  }

  // Sync local state when switching projects
  useEffect(() => {
    setProject(outletProject)
    setFigmaUrl(outletProject.figmaFileUrl ?? '')
    setFigmaNodeId(outletProject.figmaNodeId ?? '')
    setFigmaPageName(outletProject.figmaPageName ?? '')
    setFigmaVersion(outletProject.figmaVersion ?? '')
    setSaveError(null)
    setSaveFeedback(null)
    setVerifyResult(null)
    setVerifyError(null)
  }, [outletProject])

  const loadConnection = useCallback(async () => {
    setConnectionLoading(true)
    try {
      const status = await getFigmaConnection()
      setApiConnection(status)
      setConnectionError(null)
    } catch (error) {
      setApiConnection(null)
      setConnectionError(toApiError(error).message)
    } finally {
      setConnectionLoading(false)
    }
  }, [])

  const loadReadiness = useCallback(async () => {
    setPayloadLoading(true)
    setPayloadError(null)
    try {
      const [analysesRes, payloadRes] = await Promise.all([
        listAnalyses(project.id, 1, 20).catch(() => null),
        getFigmaPayload(project.id),
      ])
      if (analysesRes) {
        setHasCompletedAnalysis(analysesRes.items.some((a) => a.status === 'completed'))
      } else {
        setHasCompletedAnalysis(null)
      }
      setPayload(payloadRes)
    } catch (error) {
      setPayload(null)
      setPayloadError(toApiError(error).message)
    } finally {
      setPayloadLoading(false)
    }
  }, [project.id])

  const loadReport = useCallback(async () => {
    setReportLoading(true)
    setReportError(null)
    try {
      const latest = await getFigmaReport(project.id)
      setReport(latest)
    } catch (error) {
      setReport(null)
      setReportError(toApiError(error).message)
    } finally {
      setReportLoading(false)
    }
  }, [project.id])

  const refreshProjectFromApi = useCallback(async () => {
    const fresh = await getProject(project.id)
    const mapped = toProjectWorkspace(fresh)
    setProject(mapped)
    setFigmaUrl(mapped.figmaFileUrl ?? '')
    setFigmaNodeId(mapped.figmaNodeId ?? '')
    setFigmaPageName(mapped.figmaPageName ?? '')
    setFigmaVersion(mapped.figmaVersion ?? '')
  }, [project.id])

  useEffect(() => {
    void loadConnection()
  }, [loadConnection])

  useEffect(() => {
    void loadReadiness()
    void loadReport()
  }, [loadReadiness, loadReport])

  const connectionStatus = deriveConnectionStatus(apiConnection, connectionError)
  const extractedKey = figmaUrl.trim() ? extractFigmaFileKey(figmaUrl.trim()) : null
  const derivedNodeFromUrl = figmaUrl.trim() ? extractFigmaNodeId(figmaUrl.trim()) : null

  async function handleSaveSource() {
    if (saveBusy) return
    const cleanedUrl = figmaUrl.trim()
    const cleanedNodeId = figmaNodeId.trim()
    const cleanedPageName = figmaPageName.trim()
    const cleanedVersion = figmaVersion.trim()

    if (cleanedUrl && !isValidFigmaUrl(cleanedUrl)) {
      setSaveError(
        'Enter a valid Figma file URL such as https://www.figma.com/design/<file-key>/<file-name>.',
      )
      setSaveFeedback(null)
      return
    }
    if (cleanedNodeId && !isValidFigmaNodeId(cleanedNodeId)) {
      setSaveError('Node ID must use numeric format such as 0:1 or 0-1.')
      setSaveFeedback(null)
      return
    }
    if (!cleanedUrl && (cleanedNodeId || cleanedPageName)) {
      setSaveError('Provide a destination Figma file URL before saving a node ID or page name.')
      setSaveFeedback(null)
      return
    }
    if (cleanedVersion.length > 128) {
      setSaveError('File version must be 128 characters or fewer.')
      setSaveFeedback(null)
      return
    }

    setSaveBusy(true)
    setSaveError(null)
    setSaveFeedback(null)
    setVerifyResult(null)
    setVerifyError(null)

    const effectiveNodeId = cleanedNodeId
      ? cleanedNodeId.includes(':')
        ? cleanedNodeId
        : cleanedNodeId.replace('-', ':')
      : derivedNodeFromUrl

    try {
      await updateProject(project.id, {
        figma_file_url: cleanedUrl || null,
        figma_file_key: cleanedUrl ? extractFigmaFileKey(cleanedUrl) : null,
        figma_node_id: effectiveNodeId || null,
        figma_page_name: cleanedPageName || null,
        figma_version: cleanedVersion || null,
        figma_connection_status: cleanedUrl ? 'pending' : 'not_requested',
      })
      await refreshProjectFromApi()
      setSaveFeedback(
        cleanedUrl
          ? 'Destination Figma source saved. Verify it live if FIGMA_API_TOKEN is configured, or run the local plugin.'
          : 'Destination Figma source cleared. Other project sources were preserved.',
      )
    } catch (error) {
      setSaveError(toApiError(error).message)
    } finally {
      setSaveBusy(false)
    }
  }

  async function handleVerifyFile() {
    if (verifyBusy) return
    setVerifyBusy(true)
    setVerifyError(null)
    setVerifyResult(null)
    try {
      const result = await verifyFigmaFile(project.id)
      setVerifyResult(result)
      await refreshProjectFromApi()
    } catch (error) {
      setVerifyError(toApiError(error).message)
    } finally {
      setVerifyBusy(false)
    }
  }

  const readinessItems = [
    { label: 'Project selected', ready: Boolean(project.id), detail: project.name },
    {
      label: 'Website analysis available',
      ready: hasCompletedAnalysis === true,
      detail:
        hasCompletedAnalysis === true
          ? 'Completed analysis found'
          : hasCompletedAnalysis === false
            ? 'Run Website Analysis first'
            : 'Status unavailable',
    },
    {
      label: 'Design manifest available',
      ready: payload !== null,
      detail: payload ? `Manifest v${payload.manifest_version}` : 'No manifest generated yet',
    },
    {
      label: 'Payload endpoint ready',
      ready: payload !== null && !payloadError,
      detail: payloadError
        ? payloadError
        : payload
          ? `Ready (${payload.frames.length} planned frames)`
          : 'Waiting for design manifest',
    },
    {
      label: 'Destination Figma source saved',
      ready: Boolean(project.figmaFileUrl && project.figmaFileKey),
      detail: project.figmaFileKey
        ? `File key: ${project.figmaFileKey}`
        : 'Optional for local plugin; supply your own destination file URL',
    },
  ]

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
          Create real, editable native Figma nodes from your project manifest using the local Figma Desktop plugin. No simulated progress or fake generation results are displayed here.
        </p>
      </header>

      {/* A. Figma Connection */}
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
                A. Figma Connection
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted">
                Read-only REST API verification via server-side <code className="font-mono text-foreground">FIGMA_API_TOKEN</code>. The token never leaves the backend and is <strong>not required</strong> for local Figma Desktop plugin generation.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {connectionLoading ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-canvas px-2.5 py-1 text-[10px] font-bold tracking-wide text-muted">
                <RefreshCw aria-hidden="true" size={11} className="animate-spin" />
                CHECKING
              </span>
            ) : connectionStatus === 'connected' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-green-300 bg-green-50 px-2.5 py-1 text-[10px] font-bold tracking-wide text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200">
                <CheckCircle2 aria-hidden="true" size={11} />
                CONNECTED{apiConnection?.handle ? ` · @${apiConnection.handle}` : ''}
              </span>
            ) : connectionStatus === 'invalid_token' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-red-50 px-2.5 py-1 text-[10px] font-bold tracking-wide text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
                <AlertTriangle aria-hidden="true" size={11} />
                INVALID TOKEN
              </span>
            ) : connectionStatus === 'unreachable' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[10px] font-bold tracking-wide text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                <Unplug aria-hidden="true" size={11} />
                UNREACHABLE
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

        {(connectionError || (connectionStatus !== 'connected' && connectionStatus !== 'not_configured' && apiConnection?.message)) && (
          <p role="alert" className="mt-3 rounded-control border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            {connectionError ?? apiConnection?.message}
          </p>
        )}

        {!connectionLoading && connectionStatus !== 'connected' && (
          <p className="mt-3 rounded-control border border-border bg-canvas px-3 py-2 text-xs leading-5 text-muted">
            To enable optional REST API file verification, add{' '}
            <code className="font-mono font-semibold text-foreground">FIGMA_API_TOKEN=figd_…</code>{' '}
            to <code className="font-mono font-semibold text-foreground">apps/api/.env</code> and restart the backend API. Local Plugin API generation still works without a token.
          </p>
        )}
      </section>

      {/* B. Destination Figma File */}
      <section
        aria-labelledby="figma-source-heading"
        className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="figma-source-heading" className="text-base font-semibold text-foreground">
              B. Destination Figma File
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              Supply your own destination Figma Design file URL. No default or legacy file is pre-filled, and existing pages are never overwritten by the plugin.
            </p>
          </div>
          <span className="rounded-full border border-border bg-canvas px-2.5 py-1 text-[10px] font-bold tracking-wide text-foreground">
            {project.figmaConnectionStatus.replaceAll('_', ' ').toUpperCase()}
          </span>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="text-xs font-medium text-foreground">
            Figma file URL
            <input
              type="text"
              value={figmaUrl}
              onChange={(event) => {
                setFigmaUrl(event.target.value)
                setSaveError(null)
              }}
              placeholder="https://www.figma.com/design/<file-key>/<file-name>"
              className="mt-1.5 w-full rounded-control border border-border bg-canvas px-3 py-2 text-sm text-foreground"
            />
          </label>
          <label className="text-xs font-medium text-foreground">
            Node ID (optional)
            <input
              type="text"
              value={figmaNodeId}
              onChange={(event) => {
                setFigmaNodeId(event.target.value)
                setSaveError(null)
              }}
              placeholder="e.g. 0:1"
              className="mt-1.5 w-full rounded-control border border-border bg-canvas px-3 py-2 text-sm text-foreground"
            />
          </label>
          <label className="text-xs font-medium text-foreground">
            Page name (optional)
            <input
              type="text"
              value={figmaPageName}
              onChange={(event) => setFigmaPageName(event.target.value)}
              placeholder="Optional destination page label"
              className="mt-1.5 w-full rounded-control border border-border bg-canvas px-3 py-2 text-sm text-foreground"
            />
          </label>
          <label className="text-xs font-medium text-foreground">
            File version (optional)
            <input
              type="text"
              value={figmaVersion}
              onChange={(event) => setFigmaVersion(event.target.value)}
              placeholder="Populated on live verify"
              className="mt-1.5 w-full rounded-control border border-border bg-canvas px-3 py-2 text-sm text-foreground"
            />
          </label>
        </div>

        {(extractedKey || project.figmaFileKey) && (
          <p className="mt-3 text-xs text-muted">
            Extracted file key:{' '}
            <span className="font-mono text-foreground">{extractedKey ?? project.figmaFileKey}</span>
            {derivedNodeFromUrl && !figmaNodeId.trim() && (
              <> · URL node ID: <span className="font-mono text-foreground">{derivedNodeFromUrl}</span></>
            )}
          </p>
        )}

        {saveError && (
          <p role="alert" className="mt-3 rounded-control border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            {saveError}
          </p>
        )}

        {saveFeedback && (
          <p role="status" className="mt-3 rounded-control border border-green-300 bg-green-50 px-3 py-2 text-xs text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200">
            {saveFeedback}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={saveBusy}
            onClick={() => void handleSaveSource()}
            className="min-h-10 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50 dark:text-[#192233]"
          >
            {saveBusy ? 'Saving…' : 'Save source'}
          </button>
          <button
            type="button"
            onClick={() => void handleVerifyFile()}
            disabled={verifyBusy || !project.figmaFileUrl || connectionStatus !== 'connected'}
            title={
              connectionStatus !== 'connected'
                ? 'Configure a valid FIGMA_API_TOKEN in apps/api/.env to verify via REST API'
                : undefined
            }
            className="inline-flex min-h-10 items-center gap-2 rounded-control border border-border bg-canvas px-4 py-2 text-sm font-semibold text-foreground hover:bg-surface disabled:opacity-50"
          >
            <Link2 aria-hidden="true" size={15} />
            {verifyBusy ? 'Verifying…' : 'Verify file (REST API)'}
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
              {verifyResult.role && ` · role: ${verifyResult.role}`}
            </p>
          </div>
        )}
      </section>

      {/* C. Generation Readiness */}
      <section
        aria-labelledby="figma-readiness-heading"
        className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="figma-readiness-heading" className="text-base font-semibold text-foreground">
              C. Generation Readiness
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              Live checks against the backend API before importing into Figma Desktop.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadReadiness()}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-border bg-canvas px-3 text-xs font-semibold text-foreground hover:bg-surface"
          >
            <RefreshCw aria-hidden="true" size={13} />
            Refresh
          </button>
        </div>

        <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {readinessItems.map((item) => (
            <li
              key={item.label}
              className="flex items-start gap-2.5 rounded-control border border-border bg-canvas px-3 py-2.5"
            >
              {item.ready ? (
                <CheckCircle2 aria-hidden="true" size={15} className="mt-0.5 shrink-0 text-green-600 dark:text-green-400" />
              ) : (
                <Circle aria-hidden="true" size={15} className="mt-0.5 shrink-0 text-muted" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground">{item.label}</p>
                <p className="mt-0.5 break-words text-[11px] text-muted">{item.detail}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="block text-xs font-medium text-foreground">
            Project ID (paste into plugin)
            <div className="mt-1.5 flex gap-2">
              <input
                type="text"
                readOnly
                value={project.id}
                onFocus={(event) => event.currentTarget.select()}
                className="min-w-0 flex-1 rounded-control border border-border bg-canvas px-3 py-2 font-mono text-xs text-foreground"
              />
              <button
                type="button"
                onClick={() => void copyText('project', project.id)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-border bg-canvas px-3 text-xs font-semibold text-foreground hover:bg-surface"
              >
                <Copy aria-hidden="true" size={13} />
                {copiedKey === 'project' ? 'Copied' : 'Copy'}
              </button>
            </div>
          </label>
          <label className="block text-xs font-medium text-foreground">
            Backend payload endpoint
            <div className="mt-1.5 flex gap-2">
              <input
                type="text"
                readOnly
                value={payloadUrl}
                onFocus={(event) => event.currentTarget.select()}
                className="min-w-0 flex-1 rounded-control border border-border bg-canvas px-3 py-2 font-mono text-xs text-foreground"
              />
              <button
                type="button"
                onClick={() => void copyText('payload', payloadUrl)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-border bg-canvas px-3 text-xs font-semibold text-foreground hover:bg-surface"
              >
                <Copy aria-hidden="true" size={13} />
                {copiedKey === 'payload' ? 'Copied' : 'Copy'}
              </button>
            </div>
          </label>
        </div>
      </section>

      {/* D. Responsive Frames (manifest-backed planned frames) */}
      <section aria-labelledby="figma-frames-heading" className="space-y-3">
        <div>
          <h2 id="figma-frames-heading" className="text-base font-semibold text-foreground">
            D. Responsive Frames (Desktop 1440 · Tablet 768 · Mobile 390)
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted">
            Manifest-backed frames planned for creation inside Figma Desktop. These are distinct from verified created nodes shown in Section F.
          </p>
        </div>
        <FigmaPayloadPanels
          payload={payload}
          loading={payloadLoading}
          error={payloadError}
          figmaFileUrl={project.figmaFileUrl}
          onRetry={() => void loadReadiness()}
        />
      </section>

      {/* E. Real Generation Instructions */}
      <section
        aria-labelledby="figma-instructions-heading"
        className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5"
      >
        <h2 id="figma-instructions-heading" className="text-base font-semibold text-foreground">
          E. Real Generation Instructions (Figma Desktop Plugin)
        </h2>
        <p className="mt-1 text-xs leading-5 text-muted">
          Because Figma&apos;s REST API is read-only, native editable nodes can only be created inside Figma Desktop via the bundled development plugin.
        </p>
        <ol className="mt-3 space-y-2 text-xs leading-5 text-muted">
          <li><strong className="text-foreground">1. One-time install:</strong> In Figma Desktop, open <code className="font-mono text-foreground">Plugins → Development → Import plugin from manifest…</code> and select <code className="font-mono text-foreground">figma-plugin/manifest.json</code>.</li>
          <li><strong className="text-foreground">2. Open destination Figma file:</strong> Open your target Figma Design file (never an unrelated legacy file).</li>
          <li><strong className="text-foreground">3. Run plugin:</strong> Open <code className="font-mono text-foreground">Plugins → Development → PixelPilot Import</code>.</li>
          <li><strong className="text-foreground">4. Enter project ID:</strong> Paste <code className="font-mono text-foreground">{project.id}</code> and keep API base as <code className="font-mono text-foreground">http://localhost:8000</code>.</li>
          <li><strong className="text-foreground">5. Fetch payload &amp; build frames:</strong> Click <strong>Fetch payload &amp; build frames</strong>. The plugin creates a new uniquely named page, Desktop/Tablet/Mobile frames, sections, swatches, typography specimens, and reusable Button components.</li>
          <li><strong className="text-foreground">6. Verify output:</strong> Inspect the plugin report panel, then refresh Section F below to view the recorded report.</li>
        </ol>
      </section>

      {/* F. Generation Results (actual plugin report or honest NOT VERIFIED) */}
      <section
        aria-labelledby="figma-results-heading"
        className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary-subtle text-primary">
              <ShieldCheck aria-hidden="true" size={17} />
            </span>
            <div>
              <h2 id="figma-results-heading" className="text-base font-semibold text-foreground">
                F. Generation Results
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted">
                Actual outcome reported by the Figma Desktop plugin. No counts, node IDs, or durations are fabricated.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide ${
                report?.status === 'completed'
                  ? 'bg-green-100 text-green-900 dark:bg-green-950/60 dark:text-green-200'
                  : report?.status === 'partial'
                    ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
                    : report?.status === 'failed'
                      ? 'bg-red-100 text-red-900 dark:bg-red-950/60 dark:text-red-200'
                      : 'border border-border bg-canvas text-muted'
              }`}
            >
              {report ? report.status.toUpperCase() : 'NOT VERIFIED'}
            </span>
            <button
              type="button"
              onClick={() => void loadReport()}
              aria-label="Refresh generation results"
              className="grid size-8 place-items-center rounded-control border border-border text-muted hover:bg-canvas hover:text-foreground"
            >
              <RefreshCw aria-hidden="true" size={14} />
            </button>
          </div>
        </div>

        {reportError && (
          <p role="alert" className="mt-3 rounded-control border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            {reportError}
          </p>
        )}

        {reportLoading ? (
          <p aria-busy="true" className="mt-3 text-xs text-muted">
            Loading generation report…
          </p>
        ) : !report ? (
          <div className="mt-3 rounded-control border border-dashed border-border bg-canvas px-4 py-4 text-xs leading-5 text-muted">
            <strong className="text-foreground">NOT VERIFIED —</strong> no Figma Desktop plugin generation report has been recorded for this project yet. Run the plugin following Section E above to create actual Figma nodes and record real counts here.
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <ResultTile label="Frames created" value={String(report.frames_created.length)} />
              <ResultTile label="Sections / nodes" value={`${report.sections_created} / ${report.nodes_created}`} />
              <ResultTile label="Components / instances" value={`${report.components_created} / ${report.instances_created}`} />
              <ResultTile label="Measured duration" value={`${report.duration_ms} ms`} />
            </div>
            <div className="rounded-control bg-canvas px-3 py-2.5 text-xs leading-5 text-muted">
              <p><strong className="text-foreground">Destination file:</strong> {report.file_name ?? 'NOT VERIFIED'}</p>
              <p><strong className="text-foreground">Created page:</strong> {report.page_name ?? 'NOT VERIFIED'}{report.page_id ? ` (${report.page_id})` : ''}</p>
              <p><strong className="text-foreground">Auto Layout:</strong> {report.auto_layout_status}</p>
              <p><strong className="text-foreground">Manifest version:</strong> {report.manifest_version ?? '—'} · <strong className="text-foreground">Recorded:</strong> {new Date(report.recorded_at).toLocaleString()}</p>
            </div>
            {report.frames_created.length > 0 && (
              <ul className="space-y-1.5">
                {report.frames_created.map((frame, index) => (
                  <li
                    key={`${frame.name}-${index}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border bg-canvas px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-foreground">{frame.name}</span>
                    <span className="text-muted">
                      {frame.width}×{frame.height ?? '?'}px · {frame.sections_created} sections · Auto Layout: {frame.auto_layout_applied ? 'yes' : 'no'}
                      {frame.node_id ? ` · ${frame.node_id}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {report.skipped_operations.length > 0 && (
              <p className="text-xs text-amber-800 dark:text-amber-200">
                Skipped: {report.skipped_operations.join('; ')}
              </p>
            )}
            {report.failed_operations.length > 0 && (
              <p role="alert" className="text-xs text-red-800 dark:text-red-200">
                Failed: {report.failed_operations.join('; ')}
              </p>
            )}
            {report.warnings.length > 0 && (
              <p className="text-xs text-muted">
                Warnings: {report.warnings.join('; ')}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  )
}

function ResultTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-control border border-border bg-canvas px-3 py-2">
      <p className="text-[11px] font-medium text-muted">{label}</p>
      <p className="mt-0.5 text-base font-bold text-foreground">{value}</p>
    </div>
  )
}
