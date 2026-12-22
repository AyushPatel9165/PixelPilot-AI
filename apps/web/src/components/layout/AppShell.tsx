import { useEffect, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { Outlet, useLocation } from 'react-router-dom'
import { ThemeToggle } from '../ui/ThemeToggle'
import { Sidebar } from './Sidebar'

export function AppShell() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { pathname } = useLocation()

  useEffect(() => {
    setMobileMenuOpen(false)
  }, [pathname])

  const pageTitle = pathname === '/dashboard'
    ? 'Dashboard'
    : pathname === '/agent'
      ? 'AI Agent'
    : pathname === '/projects/new'
      ? 'Create new project'
      : pathname.endsWith('/analysis')
        ? 'Website analysis'
        : pathname.endsWith('/design-system')
          ? 'Design system'
          : pathname.endsWith('/figma')
            ? 'Figma generation'
            : pathname.endsWith('/code')
              ? 'Code generation'
              : 'Workspace'

  return (
    <div className="min-h-screen bg-canvas text-foreground md:flex">
      <div className="hidden md:block">
        <Sidebar />
      </div>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[60px] items-center justify-between border-b border-border bg-surface px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="grid size-9 place-items-center rounded-control text-muted hover:bg-primary-subtle hover:text-foreground md:hidden"
            >
              {mobileMenuOpen
                ? <X aria-hidden="true" size={18} />
                : <Menu aria-hidden="true" size={18} />}
            </button>
            <p className="text-sm text-muted">
              <span className="hidden sm:inline">Workspace / </span>
              {pageTitle}
            </p>
          </div>
          <ThemeToggle />
        </header>

        {mobileMenuOpen && (
          <div className="border-b border-border md:hidden">
            <Sidebar mobile onNavigate={() => setMobileMenuOpen(false)} />
          </div>
        )}

        <main className="mx-auto w-full max-w-screen-2xl p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
