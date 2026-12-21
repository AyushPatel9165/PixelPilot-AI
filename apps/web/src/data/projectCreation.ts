import type {
  CreateProjectValues,
  DesignFidelity,
  ProjectThemePreference,
  TargetDevice,
} from '../types/project'

export const deviceOptions: { value: TargetDevice; label: string; detail: string }[] = [
  { value: 'desktop', label: 'Desktop', detail: 'Wide workspace layouts' },
  { value: 'tablet', label: 'Tablet', detail: 'Medium screen layouts' },
  { value: 'mobile', label: 'Mobile', detail: 'Compact screen layouts' },
]

export const themeOptions: {
  value: ProjectThemePreference
  label: string
  detail: string
}[] = [
  { value: 'light', label: 'Light', detail: 'Light interface theme' },
  { value: 'dark', label: 'Dark', detail: 'Dark interface theme' },
  { value: 'both', label: 'Both', detail: 'Light and dark themes' },
]

export const fidelityOptions: { value: DesignFidelity; label: string; detail: string }[] = [
  {
    value: 'close-reference',
    label: 'Close reference',
    detail: 'Keep closely to the provided layout and style.',
  },
  {
    value: 'inspired-reference',
    label: 'Inspired by reference',
    detail: 'Use the reference as direction, with room for new ideas.',
  },
]

export function createInitialProjectValues(): CreateProjectValues {
  return {
    name: '',
    websiteUrl: '',
    figmaUrl: '',
    description: '',
    targetDevices: ['desktop', 'tablet', 'mobile'],
    themePreference: 'both',
    designFidelity: 'inspired-reference',
  }
}
