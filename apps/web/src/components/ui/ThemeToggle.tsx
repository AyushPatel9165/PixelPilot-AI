import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../../providers/ThemeProvider'

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const nextTheme = theme === 'light' ? 'dark' : 'light'
  const Icon = theme === 'light' ? Moon : Sun

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${nextTheme} theme`}
      aria-pressed={theme === 'dark'}
      className="inline-flex h-9 items-center gap-2 rounded-control border border-border bg-surface px-3 text-sm font-medium text-foreground transition-colors hover:bg-primary-subtle"
    >
      <Icon aria-hidden="true" size={16} />
      <span className="hidden sm:inline">{theme === 'light' ? 'Light' : 'Dark'}</span>
    </button>
  )
}
