import { Monitor, Smartphone, Tablet } from 'lucide-react'
import { designSystemDemo } from '../../data/designSystemDemo'
import { generationPageOptions } from '../../data/figmaGenerationDemo'
import type { DesignSystemColorName } from '../../types/designSystem'
import type {
  GenerationConfigurationState,
  GenerationTheme,
} from '../../types/figmaGeneration'
import type { TargetDevice } from '../../types/project'

interface FramePreviewProps {
  configuration: GenerationConfigurationState
}

const deviceInfo: Record<TargetDevice, { label: string; Icon: typeof Monitor; frameClass: string; aspectClass: string }> = {
  desktop: { label: 'Desktop', Icon: Monitor, frameClass: 'w-full rounded-control', aspectClass: 'aspect-[16/9]' },
  tablet: { label: 'Tablet', Icon: Tablet, frameClass: 'mx-auto w-full max-w-[400px] rounded-control', aspectClass: 'aspect-[4/3]' },
  mobile: { label: 'Mobile', Icon: Smartphone, frameClass: 'mx-auto w-full max-w-[220px] rounded-[26px]', aspectClass: 'aspect-[9/16]' },
}

function getColor(name: DesignSystemColorName, theme: GenerationTheme) {
  const token = designSystemDemo.colors.find((color) => color.name === name)
  if (!token) {
    throw new Error(`Missing demo color token: ${name}`)
  }
  return token[theme]
}

function DemoFrame({
  device,
  theme,
  pageLabel,
}: {
  device: TargetDevice
  theme: GenerationTheme
  pageLabel: string
}) {
  const info = deviceInfo[device]
  const colors = {
    background: getColor('background', theme),
    surface: getColor('surface', theme),
    text: getColor('text', theme),
    primary: getColor('primary', theme),
    secondary: getColor('secondary', theme),
    border: getColor('border', theme),
    accent: getColor('accent', theme),
  }

  return (
    <article className="min-w-0 rounded-control border border-border bg-canvas p-3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xs font-semibold text-foreground">
          <info.Icon aria-hidden="true" size={15} className="text-primary" />
          {info.label} · {theme}
        </h3>
        <span className="rounded-full bg-primary-subtle px-2 py-0.5 text-[9px] font-bold tracking-wide text-foreground">
          DEMO FRAME
        </span>
      </div>

      <div
        className={`${info.frameClass} mx-auto overflow-hidden border-2 p-1.5`}
        style={{ borderColor: colors.border }}
      >
        <div
          className={`${info.aspectClass} flex flex-col gap-2 overflow-hidden p-2 sm:p-3`}
          style={{ backgroundColor: colors.background, color: colors.text }}
        >
          <div
            className="flex min-w-0 items-center justify-between gap-1 border-b pb-2"
            style={{ borderColor: colors.border }}
          >
            <span className="truncate text-[9px] font-bold sm:text-xs">PIXELPILOT DEMO</span>
            <span className="flex shrink-0 gap-1">
              <i className="block h-1 w-3 rounded-full sm:w-5" style={{ backgroundColor: colors.secondary }} />
              <i className="block h-1 w-3 rounded-full sm:w-5" style={{ backgroundColor: colors.secondary }} />
              <i className="block h-1 w-3 rounded-full sm:w-5" style={{ backgroundColor: colors.secondary }} />
            </span>
          </div>
          <p className="truncate text-[8px] font-medium text-muted sm:text-[10px]">{pageLabel}</p>
          <div
            className="flex min-h-0 flex-1 flex-col justify-center gap-2 rounded-md p-2 sm:p-3"
            style={{ backgroundColor: colors.surface, border: `1px solid ${colors.border}` }}
          >
            <span className="h-1 w-1/3 rounded-full" style={{ backgroundColor: colors.accent }} />
            <span className="max-w-[90%] break-words text-[10px] font-bold leading-tight sm:text-sm">
              A sample experience
            </span>
            <span className="max-w-[90%] break-words text-[7px] leading-tight opacity-75 sm:text-[9px]">
              A fictional layout preview built from demo tokens.
            </span>
            <span
              className="mt-1 w-fit rounded px-2 py-1 text-[7px] font-semibold sm:text-[9px]"
              style={{ backgroundColor: colors.primary, color: theme === 'dark' ? '#10131B' : '#FFFFFF' }}
            >
              Explore
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {[0, 1, 2].map((item) => (
              <span
                key={item}
                className="h-3 rounded-sm sm:h-5"
                style={{ backgroundColor: colors.surface, border: `1px solid ${colors.border}` }}
              />
            ))}
          </div>
        </div>
      </div>
    </article>
  )
}

export function FramePreview({ configuration }: FramePreviewProps) {
  const selectedPages = generationPageOptions.filter((page) => configuration.pages.includes(page.id))
  const frames = configuration.frames.flatMap((device) =>
    configuration.themes.map((theme) => ({ device, theme })),
  )

  return (
    <section
      aria-labelledby="frame-preview-heading"
      className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5"
    >
      <header className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="frame-preview-heading" className="text-base font-semibold text-foreground">Frame Preview</h2>
          <p className="mt-1 text-xs leading-5 text-muted">
            CSS previews of the selected demo frame sizes; these are not screenshots or actual Figma frames.
          </p>
        </div>
        <span className="w-fit rounded-full bg-primary-subtle px-2.5 py-1 text-[10px] font-bold tracking-wide text-foreground">
          SIMULATED
        </span>
      </header>

      {selectedPages.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted">Selected templates:</span>
          {selectedPages.map((page) => (
            <span key={page.id} className="rounded-full border border-border bg-canvas px-2.5 py-1 text-xs text-foreground">
              {page.label}
            </span>
          ))}
        </div>
      )}

      {frames.length === 0 || selectedPages.length === 0 ? (
        <div className="rounded-control border border-dashed border-border bg-canvas px-4 py-8 text-center">
          <p className="text-sm font-medium text-foreground">No demo frames to preview</p>
          <p className="mt-1 text-xs leading-5 text-muted">
            Select at least one device, theme, and page template in Generation Configuration.
          </p>
        </div>
      ) : (
        <div className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {frames.map(({ device, theme }) => (
            <DemoFrame
              key={`${device}-${theme}`}
              device={device}
              theme={theme}
              pageLabel={selectedPages[0].label}
            />
          ))}
        </div>
      )}
    </section>
  )
}
