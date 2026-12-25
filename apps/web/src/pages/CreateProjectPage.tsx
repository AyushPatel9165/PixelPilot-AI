import { useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, LoaderCircle, Settings2, ShieldCheck, Sparkles } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError, toApiError } from '../api/client'
import { createProject as createProjectApi, uploadScreenshot } from '../api/projects'
import { startPipeline } from '../api/pipeline'
import { DesignPreferencesFields } from '../components/project/DesignPreferencesFields'
import { ProjectDetailsFields } from '../components/project/ProjectDetailsFields'
import { ScreenshotUpload } from '../components/project/ScreenshotUpload'
import { createInitialProjectValues } from '../data/projectCreation'
import type { CreateProjectRequest } from '../types/api'
import type {
  DesignFidelity,
  ProjectFormErrors,
  ProjectThemePreference,
  TargetDevice,
} from '../types/project'
import { appendScreenshotFiles, validateCreateProject } from '../utils/projectValidation'

function getServerFormErrors(error: ApiError): ProjectFormErrors {
  const formErrors: ProjectFormErrors = {}
  for (const issue of error.validationErrors) {
    const location = issue.loc.map(String)
    if (location.includes('name')) formErrors.name = issue.msg
    else if (location.includes('website_url')) formErrors.websiteUrl = issue.msg
    else if (location.includes('figma_file_url') || location.includes('figma_file_key')) formErrors.figmaUrl = issue.msg
    else if (location.includes('description')) formErrors.description = issue.msg
    else if (location.includes('target_devices')) formErrors.targetDevices = issue.msg
    else if (location.includes('screenshots')) formErrors.screenshots = issue.msg
    else if (
      location.length === 0 ||
      location.every((part) => part === 'body') ||
      /website URL|at least one screenshot/i.test(issue.msg)
    ) {
      formErrors.source = issue.msg
    }
  }
  return formErrors
}

export function CreateProjectPage() {
  const navigate = useNavigate()
  const [values, setValues] = useState(createInitialProjectValues)
  const [screenshots, setScreenshots] = useState<File[]>([])
  const [errors, setErrors] = useState<ProjectFormErrors>({})
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const submissionLock = useRef(false)

  function updateTextField(field: 'name' | 'websiteUrl' | 'figmaUrl' | 'description', value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined, source: undefined }))
    setSubmitError('')
  }

  function toggleDevice(device: TargetDevice, checked: boolean) {
    setValues((current) => ({
      ...current,
      targetDevices: checked
        ? Array.from(new Set([...current.targetDevices, device]))
        : current.targetDevices.filter((item) => item !== device),
    }))
    setErrors((current) => ({ ...current, targetDevices: undefined }))
    setSubmitError('')
  }

  function addScreenshots(incomingFiles: File[]) {
    const result = appendScreenshotFiles(screenshots, incomingFiles)
    setScreenshots(result.files)
    setErrors((current) => ({ ...current, screenshots: result.error, source: undefined }))
    setSubmitError('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submissionLock.current) return

    const nextErrors = validateCreateProject(values, screenshots)
    setErrors(nextErrors)
    setSubmitError('')
    if (Object.keys(nextErrors).length > 0) return

    submissionLock.current = true
    setIsSubmitting(true)
    try {
      const request: CreateProjectRequest = {
        name: values.name.trim(),
        website_url: values.websiteUrl.trim() || null,
        figma_file_url: values.figmaUrl.trim() || null,
        description: values.description.trim(),
        screenshots: screenshots.map(({ name, type, size }) => ({ name, type, size })),
        target_devices: [...values.targetDevices],
        theme_preference: values.themePreference,
        design_fidelity: values.designFidelity,
      }
      const project = await createProjectApi(request)
      // B2/R13: persist the actual image bytes locally. Each successful
      // upload upgrades its create-time metadata record in place; on failure
      // the metadata record remains (graceful degradation).
      for (const shot of screenshots) {
        try {
          await uploadScreenshot(project.id, shot)
        } catch {
          // Best effort — the project itself was created successfully.
        }
      }
      // With a website URL, launch the one-click pipeline and land on the
      // overview to watch it. Screenshot-only projects deliberately do NOT
      // auto-start: screenshot analysis is not supported yet (no vision
      // model configured), and silently running the demo fixture would
      // present invented content as if derived from the screenshots.
      if (request.website_url) {
        try {
          await startPipeline(project.id, { mode: 'restricted_live' })
        } catch {
          // Pipeline start is best-effort here; the overview still offers
          // the "Run full pipeline" button when a start fails.
        }
      }
      navigate(`/projects/${encodeURIComponent(project.id)}`, {
        state: { type: 'project-created', projectName: project.name },
      })
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError instanceof ApiError && apiError.status === 422) {
        const serverErrors = getServerFormErrors(apiError)
        setErrors(serverErrors)
        setSubmitError(
          Object.keys(serverErrors).length > 0
            ? 'Some project details need correction. Review the highlighted fields and try again.'
            : apiError.message,
        )
      } else {
        setSubmitError(apiError.message)
      }
    } finally {
      submissionLock.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-foreground"
        >
          <ArrowLeft aria-hidden="true" size={16} />
          Back to dashboard
        </Link>
        <p className="mt-5 text-xs font-semibold tracking-[0.14em] text-primary">
          WORKSPACE
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Create a new project
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Configure a reference and launch a new generation.
        </p>
      </header>

      <form
        id="create-project-form"
        noValidate
        aria-busy={isSubmitting}
        onSubmit={handleSubmit}
        className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.8fr)]"
      >
        <div className="min-w-0 space-y-6">
          <section
            aria-labelledby="project-details-heading"
            className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-6"
          >
            <div className="mb-5">
              <h2 id="project-details-heading" className="text-base font-semibold text-foreground">
                <span className="text-primary">01 /</span> Project details
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted">
                Give this workspace project a name and optional context.
              </p>
            </div>
            <ProjectDetailsFields values={values} errors={errors} onChange={updateTextField} />
          </section>

          <section
            aria-labelledby="reference-input-heading"
            className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-6"
          >
            <div className="mb-5">
              <h2 id="reference-input-heading" className="text-base font-semibold text-foreground">
                <span className="text-primary">02 /</span> Reference screenshots
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted">
                Upload visual references alongside a website URL. Automatic
                analysis of screenshot content is not supported yet — no
                vision model is configured.
              </p>
            </div>
            <ScreenshotUpload
              files={screenshots}
              error={errors.screenshots}
              sourceError={errors.source}
              onFilesAdded={addScreenshots}
              onRemove={(index) => {
                setScreenshots((current) => current.filter((_, itemIndex) => itemIndex !== index))
                setErrors((current) => ({ ...current, screenshots: undefined, source: undefined }))
              }}
            />
            {screenshots.length > 0 && !values.websiteUrl.trim() && (
              <p
                role="note"
                className="mt-3 rounded-control border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
              >
                Screenshot-reference analysis is not supported yet — no vision
                model is configured, so these screenshots are stored as visual
                reference only and will not be analysed. Add a website URL to
                run analysis.
              </p>
            )}
          </section>

          <section
            aria-labelledby="design-preferences-heading"
            className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-6"
          >
            <div className="mb-5">
              <h2 id="design-preferences-heading" className="text-base font-semibold text-foreground">
                <span className="text-primary">03 /</span> Design preferences
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted">
                These choices are saved with this project as setup preferences.
              </p>
            </div>
            <DesignPreferencesFields
              values={values}
              errors={errors}
              onDeviceToggle={toggleDevice}
              onThemeChange={(themePreference: ProjectThemePreference) =>
                setValues((current) => ({ ...current, themePreference }))
              }
              onFidelityChange={(designFidelity: DesignFidelity) =>
                setValues((current) => ({ ...current, designFidelity }))
              }
            />
          </section>

          <div className="rounded-control border border-border bg-surface px-4 py-3">
            <p className="flex items-start gap-2 text-xs leading-5 text-muted">
              <ShieldCheck aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-success" />
              Screenshot files are stored locally by the API (PNG, JPG, WebP or SVG,
              up to 20 MB each) and appear in the analysis reference preview.
              Nothing is sent to third-party services.
            </p>
          </div>

          {submitError && (
            <p
              role="alert"
              className="rounded-control border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
            >
              {submitError}
            </p>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              to="/dashboard"
              className="inline-flex min-h-11 items-center justify-center rounded-control border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-canvas"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-primary px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-wait disabled:opacity-70 dark:text-[#192233]"
            >
              {isSubmitting ? (
                <>
                  <LoaderCircle aria-hidden="true" size={17} className="animate-spin" />
                  Launching generation...
                </>
              ) : (
                <>
                  Start generation
                  <ArrowRight aria-hidden="true" size={17} />
                </>
              )}
            </button>
          </div>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-20">
          <section className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-control bg-primary-subtle text-primary">
                <Settings2 aria-hidden="true" size={16} />
              </span>
              <h2 className="text-sm font-semibold text-foreground">Generation settings</h2>
            </div>
            <dl className="mt-3 space-y-2.5 text-xs">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">Frontend framework</dt>
                <dd className="text-right font-medium text-foreground">Vite · React · TypeScript</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">Backend technology</dt>
                <dd className="text-right font-medium text-foreground">FastAPI · SQLite</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">QA</dt>
                <dd className="text-right font-medium text-foreground">
                  Automatic fix for failed checks (max 2 attempts)
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-control bg-primary-subtle text-primary">
                <Sparkles aria-hidden="true" size={16} />
              </span>
              <h2 className="text-sm font-semibold text-foreground">Setup summary</h2>
            </div>
            <dl className="mt-4 divide-y divide-border text-sm">
              <div className="py-3">
                <dt className="text-xs text-muted">Project</dt>
                <dd className="mt-1 break-words font-medium text-foreground">
                  {values.name.trim() || 'Name your project'}
                </dd>
              </div>
              <div className="py-3">
                <dt className="text-xs text-muted">Reference</dt>
                <dd className="mt-1 break-words font-medium text-foreground">
                  {values.websiteUrl.trim() || `${screenshots.length} screenshot${screenshots.length === 1 ? '' : 's'}`}
                </dd>
              </div>
              <div className="py-3">
                <dt className="text-xs text-muted">Target devices</dt>
                <dd className="mt-1 font-medium text-foreground">
                  {values.targetDevices.length > 0
                    ? values.targetDevices.map((device) => device.charAt(0).toUpperCase() + device.slice(1)).join(', ')
                    : 'None selected'}
                </dd>
              </div>
              <div className="py-3">
                <dt className="text-xs text-muted">Theme</dt>
                <dd className="mt-1 font-medium text-foreground">
                  {values.themePreference.charAt(0).toUpperCase() + values.themePreference.slice(1)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-card border border-border bg-primary-subtle p-4">
            <h2 className="text-sm font-semibold text-foreground">What happens next?</h2>
            <ol className="mt-3 space-y-3 text-xs leading-5 text-muted">
              <li className="flex gap-2">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-surface text-[11px] font-semibold text-primary">1</span>
                Save the project in the local database.
              </li>
              <li className="flex gap-2">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-surface text-[11px] font-semibold text-primary">2</span>
                Launch the full pipeline — analysis, design, code, and QA run as one job.
              </li>
            </ol>
            <p className="mt-3 border-t border-border/70 pt-3 text-xs leading-5 text-muted">
              The pipeline runs in the background — follow its stages live on the project overview.
            </p>
          </section>
        </aside>
      </form>
    </div>
  )
}
