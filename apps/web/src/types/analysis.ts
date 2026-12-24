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

export type NavigationCategory = 'primary' | 'footer' | 'cta' | 'content'
export type ContentScope = 'website_owned' | 'platform_chrome'
export type ColorRole =
  | 'background'
  | 'text'
  | 'primary'
  | 'secondary'
  | 'border'
  | 'accent'
  | 'cta'
  | 'decorative'
  | 'transparent'
  | 'gradient'
export type AssetSourceType = 'img' | 'srcset' | 'picture' | 'css_background' | 'other'
export type AssetVerificationStatus =
  | 'verified'
  | 'broken'
  | 'blocked'
  | 'unverified'
  | 'skipped'
export type BrowserVerificationStatus = 'verified' | 'skipped' | 'failed'

export interface AnalysisNavigationItem {
  label: Observation<string>
  href: Observation<string>
  role: Observation<string>
  normalized_url?: string | null
  category?: NavigationCategory
  occurrences?: number
  is_external?: boolean
  accessible_name?: string | null
  content_scope?: ContentScope
  classification?: string | null
  source_provenance?: string | null
}

export interface AnalysisContentSection {
  heading: Observation<string>
  heading_level: Observation<number>
  text: Observation<string>
  content_scope?: ContentScope
  classification?: string | null
  source_provenance?: string | null
}

export interface AnalysisLoadedFontFace {
  family: string
  status: string
  weight?: string | null
  style?: string | null
}

export interface AnalysisTypographyStyleEntry {
  category: 'heading' | 'body' | 'label' | 'button' | 'other'
  selector: string
  font_family?: string | null
  font_size_px?: number | null
  font_weight?: number | null
  line_height?: string | null
  letter_spacing?: string | null
  provenance?: 'observed' | 'inferred' | 'unavailable'
  source?: string | null
}

export interface AnalysisTypography {
  font_families: Observation<string[]>
  font_sizes_px: Observation<number[]>
  font_weights: Observation<number[]>
  line_heights_px: Observation<number[]>
  raw_font_declarations?: string[]
  resolved_font_families?: string[]
  fallback_fonts?: string[]
  unresolved_variables?: string[]
  letter_spacings?: string[]
  line_heights_raw?: string[]
  hierarchy?: AnalysisTypographyStyleEntry[]
  loaded_font_faces?: AnalysisLoadedFontFace[]
  source_summary?: string | null
  unavailable_fields?: string[]
}

export interface AnalysisColorSample {
  value: Observation<string>
  css_property: Observation<string>
  usage_count: Observation<number>
  normalized_value?: string | null
  format?: string | null
  role?: ColorRole | null
  is_transparent?: boolean
  is_gradient_stop?: boolean
  is_shadow?: boolean
  is_overlay?: boolean
  is_syntax_color?: boolean
  computed_validated?: boolean
  source_variable?: string | null
  provenance?: 'observed' | 'inferred' | 'unavailable' | null
  confidence?: number | null
}

export interface AnalysisFormField {
  type: Observation<string>
  name: Observation<string>
  label: Observation<string>
  required: Observation<boolean>
  accessible_name?: string | null
  selector?: string | null
}

export interface AnalysisForm {
  method: Observation<string>
  action: Observation<string>
  fields: Observation<AnalysisFormField[]>
  selector?: string | null
}

export interface AnalysisButton {
  label: Observation<string>
  type: Observation<string>
  disabled: Observation<boolean>
  visible: Observation<boolean>
  element_tag?: string
  role?: string
  accessible_name?: string | null
  selector?: string | null
  href?: string | null
  occurrences?: number
  content_scope?: ContentScope
  classification?: string | null
  attributes?: Record<string, string>
}

export interface AnalysisInteractiveComponent {
  component_type: string
  element_tag: string
  role: string
  accessible_name?: string | null
  selector?: string | null
  occurrences: number
  content_scope?: ContentScope
  classification?: string | null
  sample_names?: string[]
  sample_selectors?: string[]
  attributes: Record<string, string>
}

export interface AnalysisAsset {
  src: Observation<string>
  alt: Observation<string>
  rendered_width_px: Observation<number>
  rendered_height_px: Observation<number>
  normalized_url?: string | null
  final_url?: string | null
  source_type?: AssetSourceType
  loading?: string | null
  declared_width?: number | null
  declared_height?: number | null
  occurrences?: number
  content_scope?: ContentScope
  priority_rank?: number | null
  verification_status?: AssetVerificationStatus
  http_status?: number | null
  content_type?: string | null
  verification_error?: string | null
}

export interface AnalysisResponsiveViewport {
  viewport: Observation<{ width_px: number; height_px: number }>
  navigation_visible: Observation<boolean>
  horizontal_overflow: Observation<boolean>
  visible_heading_count: Observation<number>
  viewport_label?: string | null
  screenshot_url?: string | null
  document_width_px?: number | null
  document_height_px?: number | null
  content_width_px?: number | null
  section_spacings_px?: number[]
  grid_columns?: number[]
  typography_summary?: {
    heading_font_size_px?: number | null
    heading_line_height_px?: number | null
    body_font_size_px?: number | null
    body_line_height_px?: number | null
  } | null
  console_error_count?: number | null
  failed_request_count?: number | null
  status?: BrowserVerificationStatus
  skip_reason?: string | null
}

export interface AnalysisMetrics {
  total_links: number
  unique_links: number
  duplicate_links_removed: number
  website_owned_links?: number
  platform_chrome_links?: number
  website_owned_sections?: number
  platform_chrome_sections?: number
  raw_colors: number
  semantic_color_tokens: number
  transparent_colors: number
  gradient_colors: number
  raw_font_declarations: number
  resolved_font_families: number
  fallback_fonts_filtered: number
  raw_interactive_elements: number
  unique_component_patterns: number
  extracted_assets: number
  verified_assets: number
  broken_assets: number
  blocked_assets: number
  unverified_assets: number
  asset_verification_cap?: number
  asset_verification_cap_reached?: boolean
  analysis_mode: 'static' | 'browser_verified'
  browser_status: BrowserVerificationStatus
  browser_skip_reason?: string | null
  console_errors: string[]
  failed_requests: string[]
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
    components?: AnalysisInteractiveComponent[]
    raw_element_count?: number
    unique_pattern_count?: number
  }
  responsive: Observation<AnalysisResponsiveViewport[]>
  warnings: AnalysisWarning[]
  truncation: {
    truncated: boolean
    limits_hit: string[]
    counts: Record<string, number>
  }
  metrics?: AnalysisMetrics | null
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
