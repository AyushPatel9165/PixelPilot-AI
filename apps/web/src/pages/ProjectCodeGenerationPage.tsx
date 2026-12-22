import { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  FileCode2,
  LoaderCircle,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import { Link, useOutletContext } from 'react-router-dom'
import {
  generateCode,
  getLatestGeneration,
  getGeneratedFile,
  type GeneratedFileContents,
} from '../api/generations'
import { getLatestManifest } from '../api/manifests'
import { toApiError } from '../api/client'
import type { ApiGenerationRun } from '../types/generation'
import type { ProjectWorkspace } from '../types/project'

function statusBadge(run: ApiGenerationRun) {
  switch (run.status) {
    case 'completed':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-green-300 bg-green-50 px-3 py-1 text-xs font-semibold text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200">
          <CheckCircle2 aria-hidden="true" size={14} />
          Completed
        </span>
      )
    case 'failed':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-red-50 px-3 py-1 text-xs font-semibold text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          <AlertCircle aria-hidden="true" size={14} />
          Failed
        </span>
      )
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary-subtle px-3 py-1 text-xs font-semibold text-foreground">
          <LoaderCircle aria-hidden="true" size={14} className="animate-spin" />
          {run.status === 'queued' ? 'Queued' : 'Running'}
        </span>
      )
  }
}

export function ProjectCodeGenerationPage() {
  const project = useOutletContext<ProjectWorkspace>()
  const [run, setRun] = useState<ApiGenerationRun | null>(null)
  const [hasManifest, setHasManifest] = useState(true)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [selectedPath, setSelectedPath] = useState<string | null>(null)
  const [fileContent, setFileContent] = useState<GeneratedFileContents | null>(null)
  const [fileLoading, setFileLoading] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [latestRun, manifest] = await Promise.all([
        getLatestGeneration(project.id),
        getLatestManifest(project.id),
      ])
      setRun(latestRun)
      setHasManifest(manifest !== null)
      setError(null)
    } catch (caught) {
      setError(toApiError(caught).message)
    } finally {
      setLoading(false)
    }
  }, [project.id])

  useEffect(() => {
    setLoading(true)
    void load()
  }, [load])

  async function generate() {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const created = await generateCode(project.id)
      setRun(created)
      setHasManifest(true)
      setNotice(
        created.status === 'completed'
          ? `Generated ${created.file_count} files from design manifest v${created.manifest_version ?? '?'}.`
          : 'Generation finished with issues — see the error details below.',
      )
    } catch (caught) {
      const apiError = toApiError(caught)
      if (apiError.status === 404) {
        setHasManifest(false)
      }
      setError(apiError.message)
    } finally {
      setBusy(false)
    }
  }

  async function openFile(path: string) {
    setSelectedPath(path)
    setFileLoading(true)
    setFileError(null)
    setFileContent(null)
    try {
      setFileContent(await getGeneratedFile(project.id, path))
    } catch (caught) {
      setFileError(toApiError(caught).message)
    } finally {
      setFileLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.12em] text-primary">
            GENERATION PIPELINE
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Code Generation
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          Review generated application files and build status.
        </p>
        </div>
        <button
          type="button"
          onClick={() => void generate()}
          disabled={busy || loading}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 dark:text-[#192233]"
        >
          <Sparkles aria-hidden="true" size={16} />
          {busy ? 'Generating…' : run ? 'Regenerate code' : 'Generate code'}
        </button>
      </header>

      {notice && (
        <div
          role="status"
          className="rounded-control border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200"
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-control border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <p className="flex min-w-0 items-start gap-2 break-words">
              <AlertCircle aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
              {error}
            </p>
            {!hasManifest && (
              <Link
                to={`/projects/${project.id}/design-system`}
                className="shrink-0 rounded-control border border-red-300 px-3 py-1 text-xs font-semibold hover:bg-red-100 dark:border-red-900 dark:hover:bg-red-950"
              >
                Open Design System
              </Link>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <p
          aria-busy="true"
          className="flex items-center gap-2 rounded-card border border-border bg-surface px-4 py-4 text-sm text-muted shadow-card"
        >
          <RefreshCw aria-hidden="true" size={15} className="animate-spin" />
          Loading generation state…
        </p>
      ) : !hasManifest ? (
        <section className="rounded-card border border-dashed border-border bg-surface px-6 py-10 text-center shadow-card">
          <span className="mx-auto grid size-12 place-items-center rounded-control bg-primary-subtle text-primary">
            <FileCode2 aria-hidden="true" size={22} />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-foreground">
            Design manifest required
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted">
            Code generation consumes the versioned design manifest. Complete the
            analysis stage and generate the design system first.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link
              to={`/projects/${project.id}/design-system`}
              className="inline-flex min-h-10 items-center justify-center rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover dark:text-[#192233]"
            >
              Open Design System
            </Link>
            <Link
              to={`/projects/${project.id}/analysis`}
              className="inline-flex min-h-10 items-center justify-center rounded-control border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-canvas"
            >
              Open Website Analysis
            </Link>
          </div>
        </section>
      ) : run ? (
        <>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <div className="min-w-0 space-y-6">
          <section className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold tracking-[0.12em] text-primary">
                  GENERATION RUN
                </p>
                <h2 className="mt-1 text-lg font-semibold text-foreground">
                  {run.file_count} files generated
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Manifest v{run.manifest_version ?? '—'} · created{' '}
                  {new Date(run.created_at).toLocaleString()}
                  {run.finished_at &&
                    ` · finished ${new Date(run.finished_at).toLocaleString()}`}
                </p>
              </div>
              {statusBadge(run)}
            </div>

            {run.status === 'failed' && run.error_message && (
              <div
                role="alert"
                className="mt-4 rounded-control border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
              >
                <p className="font-semibold">{run.error_code ?? 'Generation failed'}</p>
                <p className="mt-1 break-words leading-5">{run.error_message}</p>
              </div>
            )}
          </section>

          </div>
          <section className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary-subtle text-primary">
                <FileCode2 aria-hidden="true" size={17} />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Files &amp; code preview
                </h2>
                <p className="text-xs text-muted">Selected file · click any file to read it</p>
              </div>
            </div>
            <ul className="mt-4 flex flex-wrap gap-1.5">
              {run.files.map((file) => (
                <li key={file} className="min-w-0 max-w-full">
                  <button
                    type="button"
                    onClick={() => void openFile(file)}
                    className={`max-w-full truncate rounded-control border px-2.5 py-1.5 font-mono text-[11px] transition-colors ${
                      selectedPath === file
                        ? 'border-primary bg-primary-subtle font-semibold text-foreground'
                        : 'border-border bg-canvas text-muted hover:text-foreground'
                    }`}
                    title={file}
                  >
                    {file}
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-4">
              {fileLoading ? (
                <p
                  aria-busy="true"
                  className="flex items-center gap-2 rounded-control border border-border bg-canvas px-3 py-4 text-xs text-muted"
                >
                  <LoaderCircle aria-hidden="true" size={14} className="animate-spin" />
                  Reading {selectedPath}…
                </p>
              ) : fileError ? (
                <p
                  role="alert"
                  className="rounded-control border border-red-300 bg-red-50 px-3 py-3 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
                >
                  {fileError}
                </p>
              ) : fileContent ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                    <span className="min-w-0 truncate font-mono text-foreground">
                      {fileContent.path}
                    </span>
                    <span>{fileContent.size_bytes} bytes</span>
                  </div>
                  <pre className="mt-2 max-h-96 overflow-auto rounded-control border border-border bg-canvas p-3 text-[11px] leading-5 text-foreground">
                    <code>{fileContent.content}</code>
                  </pre>
                </>
              ) : (
                <p className="rounded-control border border-dashed border-border px-3 py-6 text-center text-xs text-muted">
                  Choose a file above to preview its source.
                </p>
              )}
            </div>
          </section>
          </div>

          <section className="rounded-card border border-border bg-canvas p-4 text-xs leading-5 text-muted sm:p-5">
            <p className="font-semibold text-foreground">What happens next</p>
            <p className="mt-1">
              The Validation &amp; QA stage type-checks and builds the generated
              application, Live Preview runs it in the browser, and Export &amp;
              Delivery packages the source for download. Token fallbacks (if any)
              are disclosed in the generated README.
            </p>
          </section>
        </>
      ) : (
        <section className="rounded-card border border-dashed border-border bg-surface px-6 py-10 text-center shadow-card">
          <span className="mx-auto grid size-12 place-items-center rounded-control bg-primary-subtle text-primary">
            <FileCode2 aria-hidden="true" size={22} />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-foreground">
            No code generated yet
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted">
            The design manifest is ready. Generate the application source —
            package.json, Vite config, tokens, components and pages — in one run.
          </p>
          <button
            type="button"
            onClick={() => void generate()}
            disabled={busy}
            className="mt-5 inline-flex min-h-10 items-center justify-center gap-2 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60 dark:text-[#192233]"
          >
            <Sparkles aria-hidden="true" size={16} />
            {busy ? 'Generating…' : 'Generate code'}
          </button>
        </section>
      )}
    </div>
  )
}
