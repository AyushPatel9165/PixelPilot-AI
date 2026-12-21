import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Menu, X, Sun, Moon } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Logo, Wordmark } from '@/components/ui/Logo'
import { Container } from '@/components/layout/Container'
import { cn } from '@/utils/cn'
import { useTheme } from '@/hooks/useTheme'

interface NavItem {
  name: string
  href: string
  hasDropdown?: boolean
}

interface DropdownItem {
  name: string
  href: string
  description?: string
}

const navigation: NavItem[] = [
  { name: 'Products', href: '/products', hasDropdown: true },
  { name: 'Solutions', href: '/solutions', hasDropdown: true },
  { name: 'Community', href: '/community' },
  { name: 'Resources', href: '/resources', hasDropdown: true },
  { name: 'Pricing', href: '/pricing' },
]

const productLinks: DropdownItem[] = [
  { name: 'Cloud Infrastructure', href: '/products', description: 'Scalable cloud hosting & compute' },
  { name: 'DevOps Platform', href: '/products', description: 'CI/CD, automation & deployment' },
  { name: 'Security Suite', href: '/products', description: 'Enterprise-grade protection' },
  { name: 'Data & Analytics', href: '/products', description: 'Real-time insights & BI' },
  { name: 'AI Services', href: '/products', description: 'ML models & GenAI integration' },
  { name: 'Enterprise Apps', href: '/products', description: 'Custom business applications' },
  { name: 'Digital Workplace', href: '/products', description: 'Collaboration & productivity tools' },
]

const solutionLinks: DropdownItem[] = [
  { name: 'Cloud Migration', href: '/solutions', description: 'Seamless legacy to cloud transition' },
  { name: 'DevOps Transformation', href: '/solutions', description: 'Accelerate software delivery' },
  { name: 'Zero Trust Security', href: '/solutions', description: 'Modern security architecture' },
  { name: 'Data Modernization', href: '/solutions', description: 'Unlock value from your data' },
  { name: 'AI Adoption', href: '/solutions', description: 'Integrate AI into workflows' },
  { name: 'Application Modernization', href: '/solutions', description: 'Refactor legacy systems' },
  { name: 'Digital Workplace', href: '/solutions', description: 'Empower hybrid teams' },
  { name: 'Cost Optimization', href: '/solutions', description: 'Reduce cloud spend by 30%+' },
  { name: 'Compliance & Governance', href: '/solutions', description: 'Meet regulatory requirements' },
]

const resourceLinks: DropdownItem[] = [
  { name: 'Documentation', href: '/resources', description: 'Technical guides & API reference' },
  { name: 'Case Studies', href: '/resources', description: 'Customer success stories' },
  { name: 'Whitepapers', href: '/resources', description: 'In-depth technical analysis' },
  { name: 'Webinars', href: '/resources', description: 'Live & on-demand sessions' },
  { name: 'Blog', href: '/resources', description: 'Latest insights & updates' },
  { name: 'Training', href: '/resources', description: 'Certification & skill building' },
  { name: 'Support Center', href: '/resources', description: 'Help & troubleshooting' },
  { name: 'Community Forum', href: '/resources', description: 'Connect with experts' },
  { name: 'Status Page', href: '/resources', description: 'Real-time service status' },
]

export function Header() {
  const [isScrolled, setIsScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null)
  const { isDark, toggleTheme } = useTheme()
  const location = useLocation()

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 8)
    }
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    setMobileMenuOpen(false)
    setActiveDropdown(null)
  }, [location.pathname])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setMobileMenuOpen(false)
      setActiveDropdown(null)
    }
  }

  return (
    <header
      className={cn(
        'fixed top-0 left-0 right-0 z-50',
        'bg-neutral-950/80 backdrop-blur-xl',
        'border-b border-neutral-800',
        'transition-all duration-base',
        isScrolled && 'shadow-md bg-neutral-950/95'
      )}
      onKeyDown={handleKeyDown}
      role="banner"
    >
      <Container>
        <nav
          className="flex h-16 items-center justify-between gap-4"
          aria-label="Main navigation"
        >
          <Link
            to="/"
            className="flex items-center gap-2 shrink-0"
            aria-label="DevCore home"
          >
            <Logo product="devcore" size="lg" />
            <Wordmark size="md" />
          </Link>

          <div className="hidden md:flex md:items-center md:gap-1">
            {navigation.map((item) => (
              <DropdownItem
                key={item.name}
                item={item}
                activeDropdown={activeDropdown}
                setActiveDropdown={setActiveDropdown}
                productLinks={productLinks}
                solutionLinks={solutionLinks}
                resourceLinks={resourceLinks}
              />
            ))}
          </div>

          <div className="hidden md:flex md:items-center md:gap-3">
            <Link to="/login" className="text-body-m text-neutral-400 hover:text-neutral-0 transition-colors">
              Log in
            </Link>
            <Link to="/contact" className="text-body-m text-neutral-400 hover:text-neutral-0 transition-colors">
              Contact sales
            </Link>
            <Button size="sm" asChild className="flex items-center gap-1.5">
              <Link to="/signup">Get started</Link>
            </Button>
            <Button size="sm" asChild className="flex items-center gap-1.5" onClick={toggleTheme}>
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              {isDark ? 'Light' : 'Dark'}
            </Button>
          </div>

          <button
            className="md:hidden p-2 rounded-md text-neutral-400 hover:text-neutral-0 hover:bg-neutral-800 transition-colors"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-menu"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </nav>
      </Container>

      {mobileMenuOpen && (
        <div
          id="mobile-menu"
          className="md:hidden border-t border-neutral-800 bg-neutral-950 animate-slide-down"
          role="navigation"
          aria-label="Mobile navigation"
        >
          <Container className="py-6">
            <div className="space-y-4">
              {navigation.map((item) => (
                <MobileNavItem
                  key={item.name}
                  item={item}
                  productLinks={productLinks}
                  solutionLinks={solutionLinks}
                  resourceLinks={resourceLinks}
                />
              ))}
              <div className="pt-4 border-t border-neutral-800 flex flex-col gap-3">
                <Link
                  to="/login"
                  className="text-body-m text-neutral-400 hover:text-neutral-0 transition-colors"
                >
                  Log in
                </Link>
                <Link
                  to="/contact"
                  className="text-body-m text-neutral-400 hover:text-neutral-0 transition-colors"
                >
                  Contact sales
                </Link>
                <Button size="md" fullWidth asChild>
                  <Link to="/signup">Get started</Link>
                </Button>
              </div>
            </div>
          </Container>
        </div>
      )}

      {activeDropdown && (
        <div
          className="absolute top-full left-0 right-0 z-40 md:hidden"
          role="region"
          aria-label={`${activeDropdown} options`}
        >
          <DropdownContent
            activeDropdown={activeDropdown}
            productLinks={productLinks}
            solutionLinks={solutionLinks}
            resourceLinks={resourceLinks}
          />
        </div>
      )}
    </header>
  )
}

interface DropdownItemProps {
  item: NavItem
  activeDropdown: string | null
  setActiveDropdown: (name: string | null) => void
  productLinks: DropdownItem[]
  solutionLinks: DropdownItem[]
  resourceLinks: DropdownItem[]
}

function DropdownItem({ item, activeDropdown, setActiveDropdown, productLinks, solutionLinks, resourceLinks }: DropdownItemProps) {
  const isActive = activeDropdown === item.name
  const hasDropdown = item.hasDropdown

  if (!hasDropdown) {
    return (
      <Link
        to={item.href}
        className={cn(
          'px-3 py-2 rounded-md text-body-m font-medium transition-colors',
          'text-neutral-400 hover:text-neutral-0 hover:bg-neutral-800',
          isActive && 'text-brand-400 bg-brand-500/10'
        )}
      >
        {item.name}
      </Link>
    )
  }

  return (
    <div className="relative">
      <button
        className={cn(
          'px-3 py-2 rounded-md text-body-m font-medium transition-colors flex items-center gap-1.5',
          'text-neutral-400 hover:text-neutral-0 hover:bg-neutral-800',
          isActive && 'text-brand-400 bg-brand-500/10'
        )}
        onClick={() => setActiveDropdown(isActive ? null : item.name)}
        onMouseEnter={() => hasDropdown && setActiveDropdown(item.name)}
        aria-expanded={isActive}
        aria-haspopup="true"
        aria-controls={`${item.name.toLowerCase()}-dropdown`}
      >
        {item.name}
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isActive && (
        <DropdownContent
          activeDropdown={item.name}
          productLinks={productLinks}
          solutionLinks={solutionLinks}
          resourceLinks={resourceLinks}
        />
      )}
    </div>
  )
}

interface DropdownContentProps {
  activeDropdown: string
  productLinks: DropdownItem[]
  solutionLinks: DropdownItem[]
  resourceLinks: DropdownItem[]
}

function DropdownContent({ activeDropdown, productLinks, solutionLinks, resourceLinks }: DropdownContentProps) {
  const links = activeDropdown === 'Products'
    ? productLinks
    : activeDropdown === 'Solutions'
    ? solutionLinks
    : activeDropdown === 'Resources'
    ? resourceLinks
    : []

  return (
    <div
      id={`${activeDropdown.toLowerCase()}-dropdown`}
      className="absolute top-full left-0 right-0 z-40 bg-neutral-900 border-b border-neutral-800 shadow-xl animate-slide-down"
      role="menu"
    >
      <Container className="py-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {links.map((link) => (
            <Link
              key={link.name}
              to={link.href}
              className={cn(
                'px-4 py-3 rounded-lg transition-all',
                'text-neutral-300 hover:text-neutral-0 hover:bg-neutral-800',
                link.description && 'flex flex-col gap-1'
              )}
              role="menuitem"
            >
              <span className="font-medium">{link.name}</span>
              {link.description && (
                <span className="text-body-s text-neutral-500">{link.description}</span>
              )}
            </Link>
          ))}
        </div>
      </Container>
    </div>
  )
}

interface MobileNavItemProps {
  item: NavItem
  productLinks: DropdownItem[]
  solutionLinks: DropdownItem[]
  resourceLinks: DropdownItem[]
}

function MobileNavItem({ item, productLinks, solutionLinks, resourceLinks }: MobileNavItemProps) {
  const [expanded, setExpanded] = useState(false)
  const hasDropdown = item.hasDropdown
  const links = item.name === 'Products'
    ? productLinks
    : item.name === 'Solutions'
    ? solutionLinks
    : item.name === 'Resources'
    ? resourceLinks
    : []

  if (!hasDropdown) {
    return (
      <Link
        to={item.href}
        className="block px-3 py-2 rounded-md text-body-m font-medium text-neutral-400 hover:text-neutral-0 hover:bg-neutral-800 transition-colors"
      >
        {item.name}
      </Link>
    )
  }

  return (
    <div>
      <button
        className="w-full flex items-center justify-between px-3 py-2 rounded-md text-body-m font-medium text-neutral-400 hover:text-neutral-0 hover:bg-neutral-800 transition-colors"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
      >
        {item.name}
        <svg
          className={cn('w-4 h-4 transition-transform', expanded && 'rotate-180')}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {expanded && (
        <div className="mt-2 ml-3 space-y-2 border-l-2 border-neutral-800 pl-3 animate-fade-in">
          {links.map((link) => (
            <Link
              key={link.name}
              to={link.href}
              className="block px-2 py-1.5 rounded-md text-body-s text-neutral-400 hover:text-neutral-0 hover:bg-neutral-800 transition-colors"
            >
              {link.name}
              {link.description && (
                <span className="block text-caption text-neutral-500 mt-0.5">{link.description}</span>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}