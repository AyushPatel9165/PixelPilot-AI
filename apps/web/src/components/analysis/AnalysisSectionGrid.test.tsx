import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AnalysisSectionGrid } from './AnalysisSectionGrid'
import type { ApiAnalysisResult } from '../../types/analysis'

afterEach(() => {
  cleanup()
})

function makeBaseResult(overrides: Partial<ApiAnalysisResult> = {}): ApiAnalysisResult {
  return {
    schema_version: 1,
    mode: 'restricted_live',
    source: {
      requested_url: { provenance: 'observed', value: 'https://example.test', method: 'httpx' },
      final_url: { provenance: 'observed', value: 'https://example.test', method: 'httpx' },
      status_code: { provenance: 'observed', value: 200, method: 'httpx' },
      inspected_at: { provenance: 'observed', value: '2026-12-24T00:00:00Z', method: 'httpx' },
    },
    metadata: {
      title: { provenance: 'observed', value: 'Example Site', method: 'html.parser' },
      description: { provenance: 'observed', value: 'Example description', method: 'html.parser' },
      language: { provenance: 'observed', value: 'en', method: 'html.parser' },
      canonical_url: { provenance: 'observed', value: 'https://example.test', method: 'html.parser' },
      tags: { provenance: 'observed', value: [], method: 'html.parser' },
    },
    navigation: {
      provenance: 'observed',
      value: [
        {
          label: { provenance: 'observed', value: 'Pricing', method: 'html.parser' },
          href: { provenance: 'observed', value: '/pricing', method: 'html.parser' },
          role: { provenance: 'observed', value: 'link', method: 'html.parser' },
          normalized_url: 'https://example.test/pricing',
          category: 'primary',
          occurrences: 2,
          is_external: false,
        },
      ],
      method: 'html.parser',
    },
    sections: { provenance: 'observed', value: [], method: 'html.parser' },
    typography: {
      provenance: 'observed',
      value: {
        font_families: { provenance: 'observed', value: ['Inter'], method: 'css-parse' },
        font_sizes_px: { provenance: 'observed', value: [16, 32], method: 'css-parse' },
        font_weights: { provenance: 'observed', value: [400, 700], method: 'css-parse' },
        line_heights_px: { provenance: 'observed', value: [24], method: 'css-parse' },
        raw_font_declarations: ['"Inter", sans-serif'],
        resolved_font_families: ['Inter'],
        fallback_fonts: ['sans-serif'],
      },
      method: 'css-parse',
    },
    colors: {
      provenance: 'observed',
      value: [
        {
          value: { provenance: 'observed', value: '#635bff', method: 'css-parse' },
          css_property: { provenance: 'observed', value: 'background-color', method: 'css-parse' },
          usage_count: { provenance: 'observed', value: 3, method: 'css-parse' },
          normalized_value: '#635bff',
          role: 'primary',
          provenance: 'inferred',
          confidence: 0.65,
        },
      ],
      method: 'css-parse',
    },
    layout: { provenance: 'unavailable', value: null, reason: 'Playwright unavailable.' },
    assets: {
      provenance: 'observed',
      value: [
        {
          src: { provenance: 'observed', value: '/logo.png', method: 'html.parser' },
          alt: { provenance: 'observed', value: 'Logo', method: 'html.parser' },
          rendered_width_px: { provenance: 'inferred', value: 0, method: 'static', confidence: 0.1 },
          rendered_height_px: { provenance: 'inferred', value: 0, method: 'static', confidence: 0.1 },
          normalized_url: 'https://example.test/logo.png',
          source_type: 'img',
          verification_status: 'verified',
          http_status: 200,
        },
      ],
      method: 'html.parser',
    },
    controls: {
      forms: { provenance: 'observed', value: [], method: 'html.parser' },
      buttons: { provenance: 'observed', value: [], method: 'html.parser' },
      components: [],
      raw_element_count: 5,
      unique_pattern_count: 3,
    },
    responsive: { provenance: 'unavailable', value: null, reason: 'Playwright unavailable.' },
    warnings: [],
    truncation: { truncated: false, limits_hit: [], counts: {} },
    metrics: {
      total_links: 4,
      unique_links: 2,
      duplicate_links_removed: 2,
      raw_colors: 5,
      semantic_color_tokens: 2,
      transparent_colors: 1,
      gradient_colors: 1,
      raw_font_declarations: 2,
      resolved_font_families: 1,
      fallback_fonts_filtered: 1,
      raw_interactive_elements: 5,
      unique_component_patterns: 3,
      extracted_assets: 2,
      verified_assets: 1,
      broken_assets: 1,
      blocked_assets: 0,
      unverified_assets: 0,
      analysis_mode: 'static',
      browser_status: 'skipped',
      browser_skip_reason: 'Playwright unavailable.',
      console_errors: [],
      failed_requests: [],
    },
    ...overrides,
  }
}

describe('AnalysisSectionGrid', () => {
  it('renders separated accuracy metrics and honest SKIPPED badge when browser is unavailable', () => {
    render(<AnalysisSectionGrid result={makeBaseResult()} />)

    expect(screen.getByText('2 / 4')).toBeTruthy()
    expect(screen.getByText('2 / 5')).toBeTruthy()
    expect(screen.getAllByText('1 / 2')).toHaveLength(2)
    expect(screen.getByText('Static HTML')).toBeTruthy()
    expect(screen.getByText('SKIPPED')).toBeTruthy()
    expect(screen.getAllByText(/Playwright unavailable/i).length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('primary')).toBeTruthy()
    expect(screen.getByText(/verified HTTP 200/i)).toBeTruthy()
  })

  it('renders browser-verified viewport screenshots when available', () => {
    const result = makeBaseResult({
      responsive: {
        provenance: 'observed',
        method: 'playwright-computed',
        value: [
          {
            viewport: {
              provenance: 'observed',
              value: { width_px: 390, height_px: 844 },
              method: 'playwright-computed',
            },
            navigation_visible: { provenance: 'observed', value: true, method: 'playwright-computed' },
            horizontal_overflow: { provenance: 'observed', value: true, method: 'playwright-computed' },
            visible_heading_count: { provenance: 'observed', value: 2, method: 'playwright-computed' },
            viewport_label: 'mobile',
            screenshot_url: '/api/v1/projects/p/analyses/a/screenshots/mobile',
            document_width_px: 440,
            document_height_px: 1900,
            status: 'verified',
          },
        ],
      },
      metrics: {
        ...makeBaseResult().metrics!,
        analysis_mode: 'browser_verified',
        browser_status: 'verified',
        browser_skip_reason: null,
      },
    })

    render(<AnalysisSectionGrid result={result} />)

    expect(screen.getByText('Browser-verified')).toBeTruthy()
    expect(screen.getByAltText(/Browser-captured mobile viewport/i)).toBeTruthy()
    expect(screen.getByText(/overflow=YES/i)).toBeTruthy()
  })
})
