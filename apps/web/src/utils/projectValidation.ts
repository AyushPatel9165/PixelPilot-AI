import type { CreateProjectValues, ProjectFormErrors } from '../types/project'

export const MAX_PROJECT_NAME_LENGTH = 80
export const MAX_DESCRIPTION_LENGTH = 500
export const MAX_REFERENCE_SCREENSHOTS = 5
export const MAX_SCREENSHOT_SIZE_BYTES = 20 * 1024 * 1024

const supportedImageTypes = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
])

export function isValidWebsiteUrl(value: string) {
  try {
    const url = new URL(value)
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.hostname.length > 0 &&
      url.username.length === 0 &&
      url.password.length === 0
    )
  } catch {
    return false
  }
}

export function isValidFigmaUrl(value: string) {
  try {
    const url = new URL(value)
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      !['figma.com', 'www.figma.com'].includes(url.hostname) ||
      url.username ||
      url.password
    ) {
      return false
    }
    const parts = url.pathname.split('/').filter(Boolean)
    if (parts.length < 2 || !['design', 'file'].includes(parts[0])) {
      return false
    }
    return /^[A-Za-z0-9_-]{22,128}$/.test(parts[1])
  } catch {
    return false
  }
}

export function extractFigmaFileKey(value: string): string | null {
  if (!isValidFigmaUrl(value)) return null
  const url = new URL(value)
  const parts = url.pathname.split('/').filter(Boolean)
  return parts[1] ?? null
}

export function extractFigmaNodeId(value: string): string | null {
  try {
    const url = new URL(value)
    const raw = url.searchParams.get('node-id')
    if (!raw) return null
    const normalized = raw.includes(':') ? raw.trim() : raw.trim().replace('-', ':')
    return isValidFigmaNodeId(normalized) ? normalized : null
  } catch {
    return null
  }
}

export function isValidFigmaNodeId(value: string): boolean {
  const cleaned = value.trim()
  if (!cleaned) return true
  if (cleaned.length > 128) return false
  const normalized = cleaned.includes(':') ? cleaned : cleaned.replace('-', ':')
  return normalized.split(':').every((part) => part.length > 0 && /^\d+$/.test(part))
}

export function validateScreenshotFile(file: File): string | undefined {
  if (!supportedImageTypes.has(file.type.toLowerCase())) {
    return 'Use a PNG, JPG, WebP, or SVG image.'
  }

  if (file.size > MAX_SCREENSHOT_SIZE_BYTES) {
    return 'Each screenshot must be 20 MB or smaller.'
  }
}

function isSameFile(left: File, right: File) {
  return (
    left.name === right.name &&
    left.size === right.size &&
    left.lastModified === right.lastModified
  )
}

export function appendScreenshotFiles(
  currentFiles: File[],
  incomingFiles: File[],
): { files: File[]; error?: string } {
  const files = [...currentFiles]
  const errors: string[] = []

  for (const file of incomingFiles) {
    const fileError = validateScreenshotFile(file)
    if (fileError) {
      errors.push(`${file.name}: ${fileError}`)
      continue
    }

    if (files.some((existing) => isSameFile(existing, file))) {
      errors.push(`${file.name} has already been added.`)
      continue
    }

    if (files.length >= MAX_REFERENCE_SCREENSHOTS) {
      errors.push(`You can add up to ${MAX_REFERENCE_SCREENSHOTS} screenshots.`)
      continue
    }

    files.push(file)
  }

  return { files, error: errors.length > 0 ? errors.join(' ') : undefined }
}

export function validateCreateProject(
  values: CreateProjectValues,
  screenshots: File[],
): ProjectFormErrors {
  const errors: ProjectFormErrors = {}
  const name = values.name.trim()
  const websiteUrl = values.websiteUrl.trim()
  const figmaUrl = values.figmaUrl.trim()
  const validWebsite = websiteUrl.length > 0 && isValidWebsiteUrl(websiteUrl)
  const validFigma = figmaUrl.length > 0 && isValidFigmaUrl(figmaUrl)
  const validScreenshots = screenshots.filter(
    (file) => validateScreenshotFile(file) === undefined,
  )

  if (!name) {
    errors.name = 'Enter a project name.'
  } else if (name.length > MAX_PROJECT_NAME_LENGTH) {
    errors.name = `Project name must be ${MAX_PROJECT_NAME_LENGTH} characters or fewer.`
  }

  if (websiteUrl && !isValidWebsiteUrl(websiteUrl)) {
    errors.websiteUrl = 'Enter a full URL starting with http:// or https://.'
  }
  if (figmaUrl && !validFigma) {
    errors.figmaUrl =
      'Enter a valid Figma design URL such as https://www.figma.com/design/<file-key>/...'
  }

  if (values.description.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer.`
  }

  if (values.targetDevices.length === 0) {
    errors.targetDevices = 'Select at least one target device.'
  }

  if (screenshots.length > MAX_REFERENCE_SCREENSHOTS) {
    errors.screenshots = `You can add up to ${MAX_REFERENCE_SCREENSHOTS} screenshots.`
  } else {
    const fileErrors = screenshots
      .map((file) => {
        const error = validateScreenshotFile(file)
        return error ? `${file.name}: ${error}` : undefined
      })
      .filter((error): error is string => error !== undefined)

    if (fileErrors.length > 0) {
      errors.screenshots = fileErrors.join(' ')
    }
  }

  if (!validWebsite && !validFigma && validScreenshots.length === 0) {
    errors.source =
      'Add a valid Figma URL, website URL, or upload at least one supported screenshot.'
  }

  return errors
}
