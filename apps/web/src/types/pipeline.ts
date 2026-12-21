export type PipelineStatus = 'queued' | 'running' | 'completed' | 'failed'
export type PipelineStageName = 'analysis' | 'design-system' | 'code' | 'qa'
export type PipelineStageStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'skipped'

export interface ApiPipelineStage {
  stage: PipelineStageName
  status: PipelineStageStatus
  detail: string | null
  at: string
}

export interface ApiPipelineRun {
  id: string
  project_id: string
  status: PipelineStatus
  stage: PipelineStageName
  stages: ApiPipelineStage[]
  mode: string
  fixture_id: string | null
  error_code: string | null
  error_message: string | null
  created_at: string
  started_at: string | null
  finished_at: string | null
}
