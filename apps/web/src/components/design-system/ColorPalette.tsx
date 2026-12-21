import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { designSystemDemo } from '../../data/designSystemDemo'
import { useTheme } from '../../providers/ThemeProvider'
import { DesignSystemSection } from './DesignSystemSection'

interface CopyFeedback {
  token: string
  kind: 'success' | 'error'
  message: string
}

function fallbackCopy(value: string) {
  const textarea = document.createElement('textarea')
  textarea.value = value
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()

  try {
    return document.execCommand('copy')
  } finally {
    textarea.remove()
  }
}

async function copyToClipboard(value: string) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value)
      return
    } catch {
      if (fallbackCopy(value)) {
        return
      }
      throw new Error('Clipboard access was denied. Allow clipboard access and try again.')
    }
  }

  if (!fallbackCopy(value)) {
    throw new Error('Clipboard copy is not available in this browser.')
  }
}

export function ColorPalette() {
  const { theme } = useTheme()
  const [feedback, setFeedback] = useState<CopyFeedback | null>(null)

  async function handleCopy(token: string, value: string) {
    try {
      await copyToClipboard(value)
      setFeedback({ token, kind: 'success', message: `${value} copied to clipboard.` })
    } catch (error) {
      setFeedback({
        token,
        kind: 'error',
        message: error instanceof Error ? error.message : 'The HEX value could not be copied.',
      })
    }
  }

  return (
    <DesignSystemSection
      id="color-palette"
      title="Color Palette"
      description="Illustrative color tokens aligned with the PixelPilot UI palette; not extracted from the project source."
      className="lg:col-span-2"
    >
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {designSystemDemo.colors.map((color) => {
          const value = color[theme]
          const wasCopied = feedback?.token === color.name && feedback.kind === 'success'

          return (
            <article key={color.name} className="min-w-0 overflow-hidden rounded-control border border-border bg-canvas">
              <div
                aria-hidden="true"
                className="h-14 border-b border-border"
                style={{ backgroundColor: value }}
              />
              <div className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-foreground">{color.label}</h3>
                    <p className="mt-0.5 text-xs leading-5 text-muted">{color.usage}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-primary-subtle px-2 py-0.5 text-[9px] font-bold tracking-wide text-foreground">
                    DEMO
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <code className="break-all font-mono text-xs font-medium text-foreground">{value}</code>
                  <button
                    type="button"
                    onClick={() => void handleCopy(color.name, value)}
                    aria-label={`Copy ${color.label} HEX ${value}`}
                    className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-control border border-border bg-surface px-2.5 text-xs font-medium text-foreground hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {wasCopied ? <Check aria-hidden="true" size={13} /> : <Copy aria-hidden="true" size={13} />}
                    {wasCopied ? 'Copied' : 'Copy HEX'}
                  </button>
                </div>
              </div>
            </article>
          )
        })}
      </div>

      <p
        aria-live="polite"
        role={feedback?.kind === 'error' ? 'alert' : 'status'}
        className={`mt-3 min-h-5 text-xs ${feedback?.kind === 'error' ? 'text-red-700 dark:text-red-300' : 'text-muted'}`}
      >
        {feedback?.message ?? `Showing ${theme} theme values. Copying copies the visible HEX value.`}
      </p>
    </DesignSystemSection>
  )
}
