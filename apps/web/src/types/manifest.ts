// Trimmed mirrors of the FastAPI design-manifest schemas — only the
// fields the Design System screen renders. The API returns more keys;
// TypeScript's structural typing keeps this honest for what we read.

export type ManifestProvenanceState =
  | 'observed'
  | 'inferred'
  | 'importer_provided'
  | 'unavailable'

export interface ManifestProvenance {
  state: ManifestProvenanceState
  confidence?: number | null
  source_field?: string | null
  reason?: string | null
}

export interface ManifestColorStyle {
  name: string
  value: string
  color_space?: string | null
  provenance: ManifestProvenance
}

export interface ManifestTypography {
  font_family?: string | null
  font_size?: number | null
  font_weight?: number | null
  line_height?: number | null
  provenance: ManifestProvenance
}

export interface ManifestTypographyStyle {
  name: string
  typography: ManifestTypography
}

export interface ManifestVariable {
  name: string
  variable_type: string
  value?: unknown
  modes: Record<string, unknown>
  provenance: ManifestProvenance
}

export interface ManifestComponentVariant {
  id: string
  name?: string | null
  properties: Record<string, string>
  provenance: ManifestProvenance
}

export interface ManifestComponent {
  id: string
  name: string
  component_set_id?: string | null
  variants: ManifestComponentVariant[]
  provenance: ManifestProvenance
}

export interface ManifestNode {
  id: string
  name?: string | null
  node_type: string
  parent_id?: string | null
  children: string[]
}

export interface ManifestAsset {
  id: string
  kind: string
  format?: string | null
  source: string
  source_url?: string | null
  local_reference?: string | null
  provenance: ManifestProvenance
}

export interface ManifestPage {
  id: string
  name: string
  frame_ids: string[]
}

export interface ApiDesignManifest {
  schema_version: string
  source: {
    kind: string
    source_id: string
    name?: string | null
    source_url?: string | null
    provider: string
    provenance: ManifestProvenance
  }
  extraction: {
    status: string
    extracted_at?: string | null
    tool?: string | null
    partial: boolean
    missing_fields: string[]
    warnings: string[]
  }
  pages: ManifestPage[]
  nodes: ManifestNode[]
  components: ManifestComponent[]
  styles: {
    colors: ManifestColorStyle[]
    typography: ManifestTypographyStyle[]
    variables: ManifestVariable[]
  }
  assets: ManifestAsset[]
  warnings: string[]
  missing_fields: string[]
}

export interface ApiManifestImportResponse {
  id: string
  project_id: string
  version: number
  duplicate: boolean
  content_hash: string
  manifest: ApiDesignManifest
  created_at: string
}
