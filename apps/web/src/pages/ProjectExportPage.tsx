import { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle,
  Archive,
  Download,
  FileJson,
  FolderGit2,
  PackageCheck,
  RefreshCw,
} from 'lucide-react'
import { Link, useOutletContext } from 'react-router-dom'
import { getLatestGeneration } from '../api/generations'
import { getDesignValidation, type DesignValidation } from '../api/agents'
import { toApiError } from '../api/client'
import { ValidationTable } from '../components/validation/ValidationTable'
import type { ProjectWorkspace } from '../types/project'

const GITHUB_STEPS = [
  'Unzip the source archive into a new folder.',
  'Open a terminal in that folder (or use VS Code).',
  'git init',
  'git add .',
  'git commit -m "Initial PixelPilot AI delivery"',
  'git remote add origin https://github.com/<you>/<repo>.git',
  'git push -u origin main',
]

export function ProjectExportPage() {
  const project = useOutletContext<ProjectWorkspace>()
  const [hasGeneration, setHasGeneration] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(true)
  const [validation, setValidation] = useState<DesignValidation | null>(null)
  const [validationError, setValidationError] = useState<string | null>(null)

  const check = useCallback(async () => {
    try {
      const generation = await getLatestGeneration(project.id)
      setHasGeneration(generation !== null)
      setError(null)
    } catch (caught) {
      setError(toApiError(caught).message)
    } finally {
      setChecking(false)
    }
    try {
      const report = await getDesignValidation(project.id)
      setValidation(report)
      setValidationError(null)
    } catch (caught) {
      setValidationError(toApiError(caught).message)
    }
  }, [project.id])

  useEffect(() => {
    void check()
  }, [check])

  const base = `/api/v1/projects/${encodeURIComponent(project.id)}`

  return (
    <div className="space-y-6">
      <header className="min-w-0">
        <p className="text-xs font-semibold tracking-[0.12em] text-primary">
          OPERATIONS
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Export &amp; Delivery
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          Review and download the available deliverables.
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-control border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
        >
          <AlertCircle aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {validation ? (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-foreground">
            Design validation — every check, with its reason
          </h2>
          <ValidationTable report={validation} />
        </div>
      ) : validationError ? (
        <p className="rounded-control border border-border bg-surface px-4 py-3 text-sm text-muted shadow-card">
          Design-validation report unavailable: {validationError}
        </p>
      ) : null}

      {checking ? (
        <p
          aria-busy="true"
          className="flex items-center gap-2 rounded-card border border-border bg-surface px-4 py-4 text-sm text-muted shadow-card"
        >
          <RefreshCw aria-hidden="true" size={15} className="animate-spin" />
          Checking delivery artifacts…
        </p>
      ) : hasGeneration === false ? (
        <section className="rounded-card border border-dashed border-border bg-surface px-6 py-10 text-center shadow-card">
          <span className="mx-auto grid size-12 place-items-center rounded-control bg-primary-subtle text-primary">
            <PackageCheck aria-hidden="true" size={22} />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-foreground">
            Nothing to export yet
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted">
            The source archive contains the generated application. Run code
            generation first — the JSON archive is available for any project.
          </p>
          <Link
            to={`/projects/${project.id}/code`}
            className="mt-5 inline-flex min-h-10 items-center justify-center rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover dark:text-[#192233]"
          >
            Open Code Generation
          </Link>
        </section>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="min-w-0 break-words rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary-subtle text-primary">
                <Download aria-hidden="true" size={17} />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Generated source (ZIP)
                </h2>
                <p className="text-xs text-muted">
                  Configs, src, README, .gitignore — no node_modules or dist
                </p>
              </div>
            </div>
            <a
              href={`${base}/export/source.zip`}
              download
              className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover dark:text-[#192233]"
            >
              <Download aria-hidden="true" size={15} />
              Download source.zip
            </a>
            <ul className="mt-4 space-y-1.5 text-xs leading-5 text-muted">
              <li>• package.json with dev / build / preview scripts</li>
              <li>• Vite + TypeScript + Tailwind configuration</li>
              <li>• Design tokens, components and pages from the manifest</li>
              <li>• README with run instructions and fallback disclosure</li>
            </ul>
          </section>

          <section className="min-w-0 break-words rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary-subtle text-primary">
                <FileJson aria-hidden="true" size={17} />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Project archive (JSON)
                </h2>
                <p className="text-xs text-muted">
                  Full delivery trail: analyses, manifests, runs, QA reports,
                  design-validation checklist
                </p>
              </div>
            </div>
            <a
              href={`${base}/export/archive.json`}
              download
              className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-control border border-border bg-canvas px-4 py-2 text-sm font-semibold text-foreground hover:bg-surface"
            >
              <Archive aria-hidden="true" size={15} />
              Download archive.json
            </a>
            <ul className="mt-4 space-y-1.5 text-xs leading-5 text-muted">
              <li>• Project record and preferences</li>
              <li>• Analysis results with observations</li>
              <li>• Every design-manifest version with content hashes</li>
              <li>• Generation runs (file lists) and QA check reports</li>
              <li>• Design-validation checklist — every check with status and reason</li>
            </ul>
          </section>

          <section className="min-w-0 break-words rounded-card border border-border bg-surface p-4 shadow-card sm:p-5 lg:col-span-2">
            <div className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary-subtle text-primary">
                <FolderGit2 aria-hidden="true" size={17} />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Push to GitHub (manual delivery)
                </h2>
                <p className="text-xs text-muted">
                  After unzipping the source — run these in the project folder
                </p>
              </div>
            </div>
            <ol className="mt-4 space-y-2">
              {GITHUB_STEPS.map((step, index) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary-subtle text-[10px] font-bold text-primary">
                    {index + 1}
                  </span>
                  <code className="min-w-0 break-all rounded-control border border-border bg-canvas px-2.5 py-1 font-mono text-xs leading-5 text-foreground">
                    {step}
                  </code>
                </li>
              ))}
            </ol>
            <p className="mt-4 rounded-control border border-border bg-canvas px-3 py-2 text-xs leading-5 text-muted">
              Prefer the platform repository? Open{' '}
              <code className="font-mono">
                https://github.com/AyushPatel9165/PixelPilot-AI
              </code>{' '}
              in VS Code and push from there — this workspace keeps everything
              local until you do.
            </p>
          </section>
        </div>
      )}
    </div>
  )
}
