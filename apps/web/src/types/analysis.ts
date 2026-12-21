export type AnalysisWorkflowStatus =
  | 'not-started'
  | 'ready'
  | 'analyzing'
  | 'completed'
  | 'failed'

export type AnalysisSectionId =
  | 'overview'
  | 'structure'
  | 'navigation'
  | 'palette'
  | 'typography'
  | 'layout'
  | 'components'
  | 'responsive'
  | 'interactions'

// ---------------------------------------------------------------------------
// Analysis API types — mirror the FastAPI schemas in apps/api/app/schemas.
// ---------------------------------------------------------------------------

export type ApiAnalysisStatus =
  | 'queued'
  | 'running'
  | 'cancelling'
  | 'retrying'
  | 'completed'
  | 'failed'
  | 'cancelled'

export type ApiAnalysisMode = 'fixture' | 'restricted_live'

export type Observation<T> =
  | { provenance: 'observed'; value: T; method: string }
  | { provenance: 'inferred'; value: T; method: string; confidence: number }
  | { provenance: 'unavailable'; value: null; reason: string }

/** Unwrap an observation, returning null when the value is unavailable. */
export function observeValue<T>(observation: Observation<T> | undefined): T | null {
  if (!observation) return null
  return observation.provenance === 'unavailable' ? null : observation.value
}

export interface AnalysisNavigationItem {
  label: Observation<string>
  href: Observation<string>
  role: Observation<string>
}

export interface AnalysisContentSection {
  heading: Observation<string>
  heading_level: Observation<number>
  text: Observation<string>
}

export interface AnalysisTypography {
  font_families: Observation<string[]>
  font_sizes_px: Observation<number[]>
  font_weights: Observation<number[]>
  line_heights_px: Observation<number[]>
}

export interface AnalysisColorSample {
  value: Observation<string>
  css_property: Observation<string>
  usage_count: Observation<number>
}

export interface AnalysisFormField {
  type: Observation<string>
  name: Observation<string>
  label: Observation<string>
  required: Observation<boolean>
}

export interface AnalysisForm {
  method: Observation<string>
  action: Observation<string>
  fields: Observation<AnalysisFormField[]>
}

export interface AnalysisButton {
  label: Observation<string>
  type: Observation<string>
  disabled: Observation<boolean>
  visible: Observation<boolean>
}

export interface AnalysisAsset {
  src: Observation<string>
  alt: Observation<string>
  rendered_width_px: Observation<number>
  rendered_height_px: Observation<number>
}

export interface AnalysisWarning {
  code: string
  message: string
  provenance: 'observed' | 'inferred'
}

export interface ApiAnalysisResult {
  schema_version: 1
  mode: ApiAnalysisMode
  source: {
    requested_url: Observation<string>
    final_url: Observation<string>
    status_code: Observation<number>
    inspected_at: Observation<string>
  }
  metadata: {
    title: Observation<string>
    description: Observation<string>
    language: Observation<string>
    canonical_url: Observation<string>
    tags: Observation<Array<{ name: Observation<string>; content: Observation<string> }>>
  }
  navigation: Observation<AnalysisNavigationItem[]>
  sections: Observation<AnalysisContentSection[]>
  typography: Observation<AnalysisTypography>
  colors: Observation<AnalysisColorSample[]>
  layout: Observation<unknown[]>
  assets: Observation<AnalysisAsset[]>
  controls: {
    forms: Observation<AnalysisForm[]>
    buttons: Observation<AnalysisButton[]>
  }
  responsive: Observation<unknown[]>
  warnings: AnalysisWarning[]
  truncation: {
    truncated: boolean
    limits_hit: string[]
    counts: Record<string, number>
  }
}

export interface ApiAnalysis {
  id: string
  project_id: string
  mode: ApiAnalysisMode
  fixture_id: string | null
  status: ApiAnalysisStatus
  progress: number
  stage: string | null
  attempt_number: number
  retry_of_id: string | null
  result: ApiAnalysisResult | null
  error_code: string | null
  error_message: string | null
  created_at: string
  updated_at: string
  started_at: string | null
  finished_at: string | null
}

export interface AnalysisListResponse {
  items: ApiAnalysis[]
  page: number
  page_size: number
  total: number
  pages: number
}

export type CreateAnalysisRequest =
  | { mode: 'fixture'; fixture_id: string }
  | { mode: 'restricted_live'; fixture_id: null }

export const ACTIVE_ANALYSIS_STATUSES: readonly ApiAnalysisStatus[] = [
  'queued',
  'running',
  'cancelling',
  'retrying',
]
