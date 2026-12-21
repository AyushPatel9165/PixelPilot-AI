import type { ProjectRecord } from '../types/project'
import type {
  GenerationConfigurationState,
  GenerationPageOption,
  GenerationStageDefinition,
  GenerationTheme,
  GenerationWorkflowState,
} from '../types/figmaGeneration'

export const generationStageDefinitions: readonly GenerationStageDefinition[] = [
  {
    id: 'prepare-design-system',
    label: 'Preparing design system',
    description: 'Arrange the illustrative demo tokens for this preview.',
  },
  {
    id: 'prepare-page-layouts',
    label: 'Preparing page layouts',
    description: 'Prepare selected demo page templates.',
  },
  {
    id: 'create-components',
    label: 'Creating reusable components',
    description: 'Preview the configured component-generation step.',
  },
  {
    id: 'apply-auto-layout',
    label: 'Applying Auto Layout',
    description: 'Preview the configured Auto Layout step.',
  },
  {
    id: 'generate-responsive-frames',
    label: 'Generating responsive frames',
    description: 'Preview frames for the selected device sizes.',
  },
  {
    id: 'validate-design',
    label: 'Validating generated design',
    description: 'Show a failing validation checkpoint in the preview.',
  },
  {
    id: 'prepare-delivery',
    label: 'Preparing delivery',
    description: 'Show the final simulated delivery step.',
  },
]

export const generationPageOptions: readonly GenerationPageOption[] = [
  {
    id: 'landing',
    label: 'Landing page (demo)',
    description: 'A sample marketing layout; not imported from the project.',
  },
  {
    id: 'dashboard',
    label: 'Workspace dashboard (demo)',
    description: 'A sample product dashboard layout; not imported from the project.',
  },
  {
    id: 'product',
    label: 'Product overview (demo)',
    description: 'A sample product detail layout; not imported from the project.',
  },
]

export const GENERATION_STAGE_DURATION_MS = 320

export function createInitialGenerationConfiguration(
  project: ProjectRecord,
): GenerationConfigurationState {
  const themes: GenerationTheme[] = project.themePreference === 'both'
    ? ['light', 'dark']
    : [project.themePreference]

  return {
    frames: project.targetDevices.length > 0 ? [...project.targetDevices] : ['desktop'],
    themes,
    pages: ['landing'],
    generateComponents: true,
    autoLayout: true,
    responsiveLayout: true,
    simulateValidationFailure: false,
  }
}

export function createInitialGenerationWorkflow(projectId: string): GenerationWorkflowState {
  return {
    projectId,
    status: 'not-started',
    stages: generationStageDefinitions.map((stage) => ({
      ...stage,
      status: 'not-started',
    })),
    simulateValidationFailure: false,
    startedAt: null,
    durationMs: null,
  }
}
