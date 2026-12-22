export type TargetDevice = 'desktop' | 'tablet' | 'mobile'
export type ProjectThemePreference = 'light' | 'dark' | 'both'
export type DesignFidelity = 'close-reference' | 'inspired-reference'
export type ProjectSourceType = 'website_url' | 'screenshot' | 'figma'
export type FigmaConnectionStatus =
  | 'not_requested'
  | 'pending'
  | 'connected'
  | 'inaccessible'
  | 'invalid'

export interface CreateProjectValues {
  name: string
  websiteUrl: string
  figmaUrl: string
  description: string
  targetDevices: TargetDevice[]
  themePreference: ProjectThemePreference
  designFidelity: DesignFidelity
}

export type ProjectFormErrors = Partial<
  Record<
    'name' | 'websiteUrl' | 'figmaUrl' | 'description' | 'targetDevices' | 'screenshots' | 'source',
    string
  >
>

export interface ProjectScreenshotMetadata {
  /** Server URL of the stored image bytes, when uploaded. */
  file_url?: string | null
  name: string
  type: string
  size: number
}

export interface ProjectRecord extends CreateProjectValues {
  id: string
  createdAt: string
  status: 'draft'
  screenshots: ProjectScreenshotMetadata[]
}

export interface ProjectWorkspace extends ProjectRecord {
  updatedAt: string
  sourceType: ProjectSourceType
  figmaFileKey: string | null
  figmaFileUrl: string | null
  figmaNodeId: string | null
  figmaPageName: string | null
  figmaVersion: string | null
  figmaConnectionStatus: FigmaConnectionStatus
}

export interface ProjectCreatedLocationState {
  type: 'project-created'
  projectName: string
}

export function isProjectCreatedLocationState(
  value: unknown,
): value is ProjectCreatedLocationState {
  if (!value || typeof value !== 'object') {
    return false
  }

  const state = value as Record<string, unknown>
  return state.type === 'project-created' && typeof state.projectName === 'string'
}
