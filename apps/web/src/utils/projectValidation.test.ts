import { describe, expect, it } from 'vitest'
import {
  MAX_REFERENCE_SCREENSHOTS,
  appendScreenshotFiles,
  isValidWebsiteUrl,
  validateScreenshotFile,
} from './projectValidation'

function fakeFile(
  overrides: Partial<{ name: string; type: string; size: number }> = {},
) {
  const file = new File(['x'], overrides.name ?? 'shot.png', {
    type: overrides.type ?? 'image/png',
  })
  if (overrides.size !== undefined) {
    Object.defineProperty(file, 'size', { value: overrides.size })
  }
  return file
}

describe('validateScreenshotFile', () => {
  it('accepts a PNG within the20 MB limit', () => {
    expect(validateScreenshotFile(fakeFile())).toBeUndefined()
  })

  it('accepts SVG references (B2 / R13)', () => {
    expect(
      validateScreenshotFile(fakeFile({ name: 'a.svg', type: 'image/svg+xml' })),
    ).toBeUndefined()
  })

  it('rejects unsupported formats', () => {
    expect(
      validateScreenshotFile(fakeFile({ name: 'a.gif', type: 'image/gif' })),
    ).toContain('PNG, JPG, WebP, or SVG')
  })

  it('rejects files above the20 MB limit', () => {
    expect(
      validateScreenshotFile(fakeFile({ size: 20 * 1024 * 1024 + 1 })),
    ).toContain('20 MB')
  })
})

describe('appendScreenshotFiles', () => {
  it('appends new files', () => {
    const result = appendScreenshotFiles([], [fakeFile()])
    expect(result.files).toHaveLength(1)
    expect(result.error).toBeUndefined()
  })

  it('enforces the maximum screenshot count', () => {
    const existing = Array.from({ length: MAX_REFERENCE_SCREENSHOTS }, (_, i) =>
      fakeFile({ name: `s${i}.png` }),
    )
    const result = appendScreenshotFiles(existing, [fakeFile({ name: 'new.png' })])
    expect(result.files).toHaveLength(MAX_REFERENCE_SCREENSHOTS)
    expect(result.error).toContain(String(MAX_REFERENCE_SCREENSHOTS))
  })

  it('skips duplicate files (name + size + lastModified)', () => {
    const file = fakeFile()
    const result = appendScreenshotFiles([file], [file])
    expect(result.files).toHaveLength(1)
    expect(result.error).toContain('already been added')
  })
})

describe('isValidWebsiteUrl', () => {
  it('accepts http(s) URLs without credentials', () => {
    expect(isValidWebsiteUrl('https://example.com')).toBe(true)
  })

  it('rejects other schemes and credential-bearing URLs', () => {
    expect(isValidWebsiteUrl('ftp://example.com')).toBe(false)
    expect(isValidWebsiteUrl('https://user:pass@example.com')).toBe(false)
    expect(isValidWebsiteUrl('not-a-url')).toBe(false)
  })
})
