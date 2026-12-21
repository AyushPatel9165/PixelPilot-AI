import type {
  CreateProjectValues,
  ProjectRecord,
  ProjectScreenshotMetadata,
  ProjectThemePreference,
  TargetDevice,
  DesignFidelity,
} from '../types/project'

export const PROJECT_SESSION_STORAGE_KEY = 'pixelpilot.projects.v1'

function isTargetDevice(value: unknown): value is TargetDevice {
  return value === 'desktop' || value === 'tablet' || value === 'mobile'
}

function isProjectTheme(value: unknown): value is ProjectThemePreference {
  return value === 'light' || value === 'dark' || value === 'both'
}

function isDesignFidelity(value: unknown): value is DesignFidelity {
  return value === 'close-reference' || value === 'inspired-reference'
}

function isScreenshotMetadata(value: unknown): value is ProjectScreenshotMetadata {
  if (!value || typeof value !== 'object') {
    return false
  }

  const screenshot = value as Record<string, unknown>
  return (
    typeof screenshot.name === 'string' &&
    typeof screenshot.type === 'string' &&
    typeof screenshot.size === 'number'
  )
}

function isProjectRecord(value: unknown): value is ProjectRecord {
  if (!value || typeof value !== 'object') {
    return false
  }

  const project = value as Record<string, unknown>
  return (
    typeof project.id === 'string' &&
    typeof project.createdAt === 'string' &&
    typeof project.name === 'string' &&
    typeof project.websiteUrl === 'string' &&
    typeof project.description === 'string' &&
    project.status === 'draft' &&
    Array.isArray(project.targetDevices) &&
    project.targetDevices.every(isTargetDevice) &&
    isProjectTheme(project.themePreference) &&
    isDesignFidelity(project.designFidelity) &&
    Array.isArray(project.screenshots) &&
    project.screenshots.every(isScreenshotMetadata)
  )
}

function readProjectsFromSession(): ProjectRecord[] {
  let serialized: string | null
  try {
    serialized = window.sessionStorage.getItem(PROJECT_SESSION_STORAGE_KEY)
  } catch {
    throw new Error('This browser does not allow access to session storage.')
  }

  if (!serialized) {
    return []
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(serialized)
  } catch {
    throw new Error('Saved session project data is unreadable. Clear this tab session and try again.')
  }

  if (!Array.isArray(parsed) || !parsed.every(isProjectRecord)) {
    throw new Error('Saved session project data is invalid. Clear this tab session and try again.')
  }

  return parsed
}

export function getProjectFromSession(projectId: string): ProjectRecord | undefined {
  return readProjectsFromSession().find((project) => project.id === projectId)
}

function createUniqueProjectId(existingProjects: ProjectRecord[]) {
  let id = ''
  do {
    id = `project-${window.crypto.randomUUID()}`
  } while (existingProjects.some((project) => project.id === id))
  return id
}

export function saveProjectToSession(
  values: CreateProjectValues,
  screenshots: ProjectScreenshotMetadata[],
): ProjectRecord {
  const existingProjects = readProjectsFromSession()
  const project: ProjectRecord = {
    ...values,
    targetDevices: [...values.targetDevices],
    id: createUniqueProjectId(existingProjects),
    createdAt: new Date().toISOString(),
    status: 'draft',
    screenshots: screenshots.map((screenshot) => ({ ...screenshot })),
  }

  try {
    window.sessionStorage.setItem(
      PROJECT_SESSION_STORAGE_KEY,
      JSON.stringify([...existingProjects, project]),
    )
  } catch {
    throw new Error('Could not save this project in the current browser tab. Check available storage and try again.')
  }

  return project
}
