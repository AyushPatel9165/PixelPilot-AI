import type {
  CreateProjectValues,
  DesignFidelity,
  ProjectFormErrors,
  ProjectThemePreference,
  TargetDevice,
} from '../../types/project'
import { deviceOptions, fidelityOptions, themeOptions } from '../../data/projectCreation'

interface DesignPreferencesFieldsProps {
  values: CreateProjectValues
  errors: ProjectFormErrors
  onDeviceToggle: (device: TargetDevice, checked: boolean) => void
  onThemeChange: (theme: ProjectThemePreference) => void
  onFidelityChange: (fidelity: DesignFidelity) => void
}

const optionCardClass =
  'rounded-control border border-border bg-surface p-3 transition-colors peer-checked:border-primary peer-checked:bg-primary-subtle peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-primary'

export function DesignPreferencesFields({
  values,
  errors,
  onDeviceToggle,
  onThemeChange,
  onFidelityChange,
}: DesignPreferencesFieldsProps) {
  return (
    <div className="space-y-6">
      <fieldset
        aria-describedby={errors.targetDevices ? 'target-devices-error' : undefined}
        aria-invalid={Boolean(errors.targetDevices)}
      >
        <legend className="text-sm font-medium text-foreground">Target devices</legend>
        <p className="mt-1 text-xs text-muted">Choose one or more screen sizes.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {deviceOptions.map(({ value, label, detail }) => (
            <label key={value} className="cursor-pointer">
              <input
                type="checkbox"
                name="targetDevices"
                value={value}
                checked={values.targetDevices.includes(value)}
                onChange={(event) => onDeviceToggle(value, event.target.checked)}
                className="peer sr-only"
              />
              <span className={`${optionCardClass} block`}>
                <span className="block text-sm font-medium text-foreground">{label}</span>
                <span className="mt-1 block text-xs leading-5 text-muted">{detail}</span>
              </span>
            </label>
          ))}
        </div>
        {errors.targetDevices && (
          <p id="target-devices-error" role="alert" className="mt-2 text-xs text-red-700 dark:text-red-300">
            {errors.targetDevices}
          </p>
        )}
      </fieldset>

      <fieldset>
        <legend className="text-sm font-medium text-foreground">Theme preference</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {themeOptions.map(({ value, label, detail }) => (
            <label key={value} className="cursor-pointer">
              <input
                type="radio"
                name="themePreference"
                value={value}
                checked={values.themePreference === value}
                onChange={() => onThemeChange(value)}
                className="peer sr-only"
              />
              <span className={`${optionCardClass} block`}>
                <span className="block text-sm font-medium text-foreground">{label}</span>
                <span className="mt-1 block text-xs leading-5 text-muted">{detail}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-medium text-foreground">Design fidelity</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {fidelityOptions.map(({ value, label, detail }) => (
            <label key={value} className="cursor-pointer">
              <input
                type="radio"
                name="designFidelity"
                value={value}
                checked={values.designFidelity === value}
                onChange={() => onFidelityChange(value)}
                className="peer sr-only"
              />
              <span className={`${optionCardClass} block`}>
                <span className="block text-sm font-medium text-foreground">{label}</span>
                <span className="mt-1 block text-xs leading-5 text-muted">{detail}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  )
}
