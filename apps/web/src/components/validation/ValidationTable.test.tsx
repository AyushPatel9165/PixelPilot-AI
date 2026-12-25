import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ValidationTable } from './ValidationTable'
import type { DesignValidation } from '../../api/agents'

const REPORT: DesignValidation = {
  schema: 'pixelpilot.design-validation/1',
  project_id: '11111111-2222-4333-8444-555555555555',
  project_name: 'Northstar',
  generated_at: '2026-12-25T06:52:07.000Z',
  status: 'failed',
  scope: 'delivery',
  source_classification: null,
  qa_summary: { scope: 'generated-app', passed: 9, failed: 0, skipped: 4, total: 13 },
  summary: { passed: 1, warning: 1, failed: 1, skipped: 1, unverified: 1, total: 5 },
  checks: [
    { id: 'analysis_complete', label: 'Analysis complete', status: 'passed', detail: '29 sections extracted.', required: true },
    { id: 'spacing_disclosure', label: 'Spacing disclosed', status: 'warning', detail: 'Built-in scale applied and disclosed.', required: true },
    { id: 'typography', label: 'Typography extracted', status: 'failed', detail: 'No typography entries in the manifest.', required: true },
    { id: 'visual_match', label: 'Output matches website', status: 'skipped', detail: 'Generated app is not built yet; run QA.', required: true },
    { id: 'figma_report', label: 'Figma plugin report', status: 'unverified', detail: 'No plugin report recorded yet.', required: false },
  ],
}

afterEach(() => {
  cleanup()
})

describe('ValidationTable', () => {
  it('shows every check with its status badge and reason', () => {
    render(<ValidationTable report={REPORT} />)

    // Every label and reason is rendered (the failing check additionally
    // appears in the "Action required" list, so use getAllByText).
    for (const check of REPORT.checks) {
      expect(screen.getAllByText(check.label).length).toBeGreaterThanOrEqual(1)
      expect(screen.getAllByText(check.detail).length).toBeGreaterThanOrEqual(1)
    }
    expect(screen.getByText('Passed')).toBeTruthy()
    expect(screen.getByText('Warning')).toBeTruthy()
    expect(screen.getAllByText('Failed').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('Skipped')).toBeTruthy()
    expect(screen.getByText('Unverified')).toBeTruthy()
    expect(screen.getByText(/Delivery has failing checks/)).toBeTruthy()
  })
})
