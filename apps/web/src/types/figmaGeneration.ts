import type { TargetDevice } from './project'

export type GenerationTheme = 'light' | 'dark'
export type GenerationPageId = 'landing' | 'dashboard' | 'product'
export type GenerationStageId =
  | 'prepare-design-system'
  | 'prepare-page-layouts'
  | 'create-components'
  | 'apply-auto-layout'
  | 'generate-responsive-frames'
  | 'validate-design'
  | 'prepare-delivery'

export type GenerationStageStatus = 'not-started' | 'running' | 'completed' | 'failed'
export type GenerationStatus = 'not-started' | 'running' | 'completed' | 'failed' | 'cancelled'
export type ValidationResultStatus = 'PASS' | 'FAIL' | 'NOT VERIFIED'

export interface GenerationConfigurationState {
  frames: TargetDevice[]
  themes: GenerationTheme[]
  pages: GenerationPageId[]
  generateComponents: boolean
  autoLayout: boolean
  responsiveLayout: boolean
  simulateValidationFailure: boolean
}

export interface GenerationStageDefinition {
  id: GenerationStageId
  label: string
  description: string
}

export interface GenerationStageState extends GenerationStageDefinition {
  status: GenerationStageStatus
}

export interface GenerationWorkflowState {
  projectId: string
  status: GenerationStatus
  stages: GenerationStageState[]
  simulateValidationFailure: boolean
  startedAt: number | null
  durationMs: number | null
}

export interface GenerationPageOption {
  id: GenerationPageId
  label: string
  description: string
}

export interface GenerationValidationResult {
  id: string
  label: string
  status: ValidationResultStatus
  detail: string
}
