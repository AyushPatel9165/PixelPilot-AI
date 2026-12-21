import type {
  DesignFidelity,
  FigmaConnectionStatus,
  ProjectScreenshotMetadata,
  ProjectThemePreference,
  TargetDevice,
} from './project'

export type ApiProjectSourceType = 'website_url' | 'screenshot' | 'figma'
export type ApiProjectStatus = 'draft'

export interface ApiProject {
  id: string
  name: string
  description: string
  source_type: ApiProjectSourceType
  website_url: string | null
  figma_file_key: string | null
  figma_file_url: string | null
  figma_node_id: string | null
  figma_page_name: string | null
  figma_version: string | null
  figma_connection_status: FigmaConnectionStatus
  screenshots: ProjectScreenshotMetadata[]
  target_devices: TargetDevice[]
  theme_preference: ProjectThemePreference
  design_fidelity: DesignFidelity
  status: ApiProjectStatus
  created_at: string
  updated_at: string
}

export interface CreateProjectRequest {
  name: string
  description: string
  website_url: string | null
  figma_file_url?: string | null
  figma_file_key?: string | null
  figma_node_id?: string | null
  figma_page_name?: string | null
  figma_version?: string | null
  figma_connection_status?: FigmaConnectionStatus
  screenshots: ProjectScreenshotMetadata[]
  target_devices: TargetDevice[]
  theme_preference: ProjectThemePreference
  design_fidelity: DesignFidelity
}

export interface ProjectListResponse {
  items: ApiProject[]
  page: number
  page_size: number
  total: number
  pages: number
}

export type UpdateProjectRequest = Partial<
  Pick<CreateProjectRequest,
    | 'name'
    | 'description'
    | 'website_url'
    | 'figma_file_url'
    | 'figma_file_key'
    | 'figma_node_id'
    | 'figma_page_name'
    | 'figma_version'
    | 'figma_connection_status'
    | 'screenshots'
    | 'target_devices'
    | 'theme_preference'
    | 'design_fidelity'
  >
>

export interface ApiValidationIssue {
  loc: Array<string | number>
  msg: string
  type: string
}
