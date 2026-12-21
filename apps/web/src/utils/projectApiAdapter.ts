import type { ApiProject } from '../types/api'
import type { ProjectWorkspace } from '../types/project'

export function toProjectWorkspace(project: ApiProject): ProjectWorkspace {
  return {
    id: project.id,
    name: project.name,
    websiteUrl: project.website_url ?? '',
    figmaUrl: project.figma_file_url ?? '',
    description: project.description,
    targetDevices: [...project.target_devices],
    themePreference: project.theme_preference,
    designFidelity: project.design_fidelity,
    createdAt: project.created_at,
    updatedAt: project.updated_at,
    status: project.status,
    screenshots: project.screenshots.map((screenshot) => ({ ...screenshot })),
    sourceType: project.source_type,
    figmaFileKey: project.figma_file_key,
    figmaFileUrl: project.figma_file_url,
    figmaNodeId: project.figma_node_id,
    figmaPageName: project.figma_page_name,
    figmaVersion: project.figma_version,
    figmaConnectionStatus: project.figma_connection_status,
  }
}
