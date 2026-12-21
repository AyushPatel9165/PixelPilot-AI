export type GenerationStatus = 'queued' | 'running' | 'completed' | 'failed'

export interface ApiGenerationRun {
  id: string
  project_id: string
  status: GenerationStatus
  manifest_version: number | null
  files: string[]
  file_count: number
  error_code: string | null
  error_message: string | null
  created_at: string
  started_at: string | null
  finished_at: string | null
}
