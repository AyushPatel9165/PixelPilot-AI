import type { TargetDevice } from '../../types/project'
import type {
  GenerationConfigurationState,
  GenerationTheme,
} from '../../types/figmaGeneration'
import { generationPageOptions } from '../../data/figmaGenerationDemo'

interface GenerationConfigurationProps {
  configuration: GenerationConfigurationState
  disabled: boolean
  issues: string[]
  onChange: (configuration: GenerationConfigurationState) => void
}

const deviceOptions: { value: TargetDevice; label: string }[] = [
  { value: 'desktop', label: 'Desktop' },
  { value: 'tablet', label: 'Tablet' },
  { value: 'mobile', label: 'Mobile' },
]

const themeOptions: { value: GenerationTheme; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

function toggleSelection<T extends string>(
  selected: T[],
  value: T,
  checked: boolean,
): T[] {
  if (checked) {
    return selected.includes(value) ? selected : [...selected, value]
  }
  return selected.filter((item) => item !== value)
}

function SelectionCheckbox({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean
  disabled: boolean
  label: string
  onChange: (checked: boolean) => void
}) {
  return (
    <label className={`flex min-h-10 items-center gap-2 rounded-control border border-border bg-canvas px-3 py-2 text-sm text-foreground ${
      disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:border-primary'
    }`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 shrink-0 accent-primary focus-visible:ring-2 focus-visible:ring-primary"
      />
      <span className="min-w-0 break-words">{label}</span>
    </label>
  )
}

export function GenerationConfiguration({
  configuration,
  disabled,
  issues,
  onChange,
}: GenerationConfigurationProps) {
  function update<K extends keyof GenerationConfigurationState>(
    key: K,
    value: GenerationConfigurationState[K],
  ) {
    onChange({ ...configuration, [key]: value })
  }

  return (
    <section
      aria-labelledby="generation-configuration-heading"
      className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5"
    >
      <header className="mb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="generation-configuration-heading" className="text-base font-semibold text-foreground">
            Generation Configuration
          </h2>
          <span className="rounded-full bg-primary-subtle px-2.5 py-1 text-[10px] font-bold tracking-wide text-foreground">
            DEMO SETTINGS
          </span>
        </div>
        <p className="mt-1 text-xs leading-5 text-muted">
          Choose which demo frames and preview steps to include. These selections do not create Figma content.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-2">
        <fieldset disabled={disabled} className="min-w-0">
          <legend className="text-sm font-semibold text-foreground">Frames</legend>
          <p className="mt-1 text-xs leading-5 text-muted">Select one or more viewport sizes.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {deviceOptions.map(({ value, label }) => (
              <SelectionCheckbox
                key={value}
                label={label}
                checked={configuration.frames.includes(value)}
                disabled={disabled}
                onChange={(checked) => update(
                  'frames',
                  toggleSelection(configuration.frames, value, checked),
                )}
              />
            ))}
          </div>
        </fieldset>

        <fieldset disabled={disabled} className="min-w-0">
          <legend className="text-sm font-semibold text-foreground">Themes</legend>
          <p className="mt-1 text-xs leading-5 text-muted">Choose light and/or dark demo frames.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {themeOptions.map(({ value, label }) => (
              <SelectionCheckbox
                key={value}
                label={label}
                checked={configuration.themes.includes(value)}
                disabled={disabled}
                onChange={(checked) => update(
                  'themes',
                  toggleSelection(configuration.themes, value, checked),
                )}
              />
            ))}
          </div>
        </fieldset>

        <fieldset disabled={disabled} className="min-w-0 lg:col-span-2">
          <legend className="text-sm font-semibold text-foreground">Pages / frame templates</legend>
          <p className="mt-1 text-xs leading-5 text-muted">
            Demo templates only; these are not pages discovered from the website.
          </p>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            {generationPageOptions.map((page) => (
              <label
                key={page.id}
                className={`min-w-0 rounded-control border border-border bg-canvas p-3 ${
                  disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:border-primary'
                }`}
              >
                <span className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={configuration.pages.includes(page.id)}
                    disabled={disabled}
                    onChange={(event) => update(
                      'pages',
                      toggleSelection(
                        configuration.pages,
                        page.id,
                        event.target.checked,
                      ),
                    )}
                    className="mt-0.5 size-4 shrink-0 accent-primary focus-visible:ring-2 focus-visible:ring-primary"
                  />
                  <span className="min-w-0">
                    <span className="block break-words text-sm font-medium text-foreground">{page.label}</span>
                    <span className="mt-1 block break-words text-xs leading-5 text-muted">{page.description}</span>
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <fieldset disabled={disabled} className="mt-5 grid gap-2 border-t border-border pt-4 sm:grid-cols-2">
        <legend className="sr-only">Optional generation steps</legend>
        <SelectionCheckbox
          label="Generate reusable components"
          checked={configuration.generateComponents}
          disabled={disabled}
          onChange={(checked) => update('generateComponents', checked)}
        />
        <SelectionCheckbox
          label="Apply Auto Layout"
          checked={configuration.autoLayout}
          disabled={disabled}
          onChange={(checked) => update('autoLayout', checked)}
        />
        <SelectionCheckbox
          label="Generate responsive layouts"
          checked={configuration.responsiveLayout}
          disabled={disabled}
          onChange={(checked) => update('responsiveLayout', checked)}
        />
        <SelectionCheckbox
          label="Preview a failing validation step"
          checked={configuration.simulateValidationFailure}
          disabled={disabled}
          onChange={(checked) => update('simulateValidationFailure', checked)}
        />
      </fieldset>

      {configuration.simulateValidationFailure && (
        <p className="mt-3 rounded-control border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          Preview scenario: the demo workflow stops at validation so you can see the failure state. Real imports run through the Figma plugin.
        </p>
      )}

      {issues.length > 0 && (
        <ul role="alert" className="mt-4 space-y-1 rounded-control border border-red-300 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {issues.map((issue) => <li key={issue}>{issue}</li>)}
        </ul>
      )}
    </section>
  )
}
