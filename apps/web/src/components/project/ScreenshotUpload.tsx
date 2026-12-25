import { useEffect, useState, type DragEvent } from 'react'
import { ImagePlus, Trash2, UploadCloud } from 'lucide-react'
import {
  MAX_REFERENCE_SCREENSHOTS,
  MAX_SCREENSHOT_SIZE_BYTES,
} from '../../utils/projectValidation'

interface ScreenshotPreview {
  file: File
  url: string
  index: number
}

interface ScreenshotUploadProps {
  files: File[]
  error?: string
  sourceError?: string
  onFilesAdded: (files: File[]) => void
  onRemove: (index: number) => void
}

function formatFileSize(size: number) {
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

export function ScreenshotUpload({
  files,
  error,
  sourceError,
  onFilesAdded,
  onRemove,
}: ScreenshotUploadProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [previews, setPreviews] = useState<ScreenshotPreview[]>([])

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file))
    setPreviews(files.map((file, index) => ({ file, url: urls[index], index })))

    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [files])

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
    onFilesAdded(Array.from(event.dataTransfer.files))
  }

  const descriptionIds = [
    'screenshot-guidance',
    error ? 'screenshot-error' : undefined,
    sourceError ? 'project-source-error' : undefined,
  ].filter(Boolean).join(' ')

  return (
    <div>
      <div
        onDragOver={(event) => {
          event.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-card border border-dashed p-4 transition-colors sm:p-5 ${
          isDragging ? 'border-primary bg-primary-subtle' : 'border-border bg-canvas'
        }`}
      >
        <input
          id="reference-screenshots"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          multiple
          className="peer sr-only"
          aria-invalid={Boolean(error || sourceError)}
          aria-describedby={descriptionIds}
          onChange={(event) => {
            onFilesAdded(Array.from(event.currentTarget.files ?? []))
            event.currentTarget.value = ''
          }}
        />
        <label
          htmlFor="reference-screenshots"
          className="flex cursor-pointer flex-col items-center justify-center rounded-control px-3 py-6 text-center transition-colors hover:bg-surface peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-primary"
        >
          <span className="grid size-10 place-items-center rounded-full bg-primary-subtle text-primary">
            <UploadCloud aria-hidden="true" size={19} />
          </span>
          <span className="mt-3 text-sm font-medium text-foreground">
            Drop screenshots here or <span className="text-primary underline underline-offset-2">browse files</span>
          </span>
          <span id="screenshot-guidance" className="mt-1 text-xs leading-5 text-muted">
            PNG, JPG, WebP, or SVG · up to 20 MB each · max {MAX_REFERENCE_SCREENSHOTS} images
          </span>
        </label>
      </div>

      <p className="mt-2 text-xs leading-5 text-muted">
        Files are stored locally by the API (never sent to third parties) and
        appear in the analysis reference preview after the project is created.
        Automatic analysis of screenshot content is not supported yet — no
        vision model is configured.
      </p>

      {(error || sourceError) && (
        <div className="mt-2 space-y-1">
          {error && (
            <p id="screenshot-error" role="alert" className="text-xs leading-5 text-red-700 dark:text-red-300">
              {error}
            </p>
          )}
          {sourceError && (
            <p id="project-source-error" role="alert" className="text-xs leading-5 text-red-700 dark:text-red-300">
              {sourceError}
            </p>
          )}
        </div>
      )}

      {previews.length === 0 ? (
        <div className="mt-4 flex items-center gap-2 rounded-control border border-border bg-surface px-3 py-3 text-xs text-muted">
          <ImagePlus aria-hidden="true" size={15} />
          No reference screenshots added.
        </div>
      ) : (
        <ul aria-label="Uploaded screenshot previews" className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {previews.map(({ file, url, index }) => (
            <li key={`${file.name}-${file.lastModified}-${index}`} className="overflow-hidden rounded-control border border-border bg-surface">
              <div className="aspect-[4/3] bg-canvas">
                <img src={url} alt={`Preview of ${file.name}`} className="h-full w-full object-cover" />
              </div>
              <div className="flex items-start justify-between gap-2 p-2.5">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-foreground" title={file.name}>{file.name}</p>
                  <p className="mt-0.5 text-[11px] text-muted">{formatFileSize(file.size)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemove(index)}
                  aria-label={`Remove ${file.name}`}
                  className="grid size-7 shrink-0 place-items-center rounded-control text-muted hover:bg-red-100 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-red-950 dark:hover:text-red-200"
                >
                  <Trash2 aria-hidden="true" size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {files.length > 0 && (
        <p className="mt-2 text-xs text-muted">
          {files.length} of {MAX_REFERENCE_SCREENSHOTS} screenshots selected
          {' · '}
          each must be {formatFileSize(MAX_SCREENSHOT_SIZE_BYTES)} or smaller
        </p>
      )}
    </div>
  )
}
