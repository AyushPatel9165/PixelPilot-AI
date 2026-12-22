import {
  ArrowRight,
  Check,
  Code2,
  Figma,
  Github,
  Moon,
  MonitorPlay,
  PackageCheck,
  Palette,
  ShieldCheck,
  Sun,
  Workflow,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTheme } from '../providers/ThemeProvider'

const FEATURES = [
  {
    icon: Figma,
    title: 'Figma import',
    body: 'Bring your frames in through the bundled plugin or the REST payload — editable design data, not flat images.',
  },
  {
    icon: Workflow,
    title: 'One-click pipeline',
    body: 'Analysis, design system, code and QA run as one background pipeline with live stage tracking.',
  },
  {
    icon: Palette,
    title: 'Design system extraction',
    body: 'Colors, typography, spacing and components are lifted from your design into a versioned manifest.',
  },
  {
    icon: Code2,
    title: 'Real code generation',
    body: 'Vite + React + TypeScript + Tailwind source files you can read, run and export — no lock-in.',
  },
  {
    icon: ShieldCheck,
    title: 'QA with auto-fix',
    body: 'Thirteen automated checks with a bounded two-attempt fix cycle. Every attempt is logged.',
  },
  {
    icon: MonitorPlay,
    title: 'Preview & export',
    body: 'Run the built app in a live browser preview, then ship it as a ZIP or push it to GitHub.',
  },
] as const

const STEPS = [
  { n: '01', title: 'Import design', body: 'Figma frames or a website URL' },
  { n: '02', title: 'Analyze structure', body: 'Sections, components, breakpoints' },
  { n: '03', title: 'Build design system', body: 'Versioned token manifest' },
  { n: '04', title: 'Generate code', body: 'Full Vite + React source' },
  { n: '05', title: 'Validate & auto-fix', body: '13 checks, bounded retries' },
  { n: '06', title: 'Preview & ship', body: 'Live preview, ZIP, GitHub' },
] as const

const STATS = [
  { value: '13', label: 'automated QA checks' },
  { value: '3', label: 'breakpoints — 1440 / 768 / 390' },
  { value: '2', label: 'theme modes — light & dark' },
  { value: '0', label: 'third-party uploads' },
] as const

function LogoMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className="size-8 shrink-0">
      <rect width="32" height="32" rx="7" fill="#2563eb" />
      <rect x="7" y="7" width="7" height="7" fill="#ffffff" />
      <rect x="18" y="7" width="7" height="7" fill="#93c5fd" />
      <rect x="7" y="18" width="7" height="7" fill="#93c5fd" />
      <rect x="18" y="18" width="7" height="7" fill="#ffffff" />
    </svg>
  )
}

function BrowserFrame() {
  return (
    <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
      <div className="flex items-center gap-2 border-b border-border bg-canvas px-4 py-2.5">
        <span className="size-2.5 rounded-full bg-[#f87171]" />
        <span className="size-2.5 rounded-full bg-[#fbbf24]" />
        <span className="size-2.5 rounded-full bg-[#34d399]" />
        <span className="ml-3 hidden truncate rounded-control border border-border bg-surface px-3 py-0.5 text-[11px] text-muted sm:block">
          localhost:5173/dashboard
        </span>
      </div>
      <div className="relative aspect-[16/10] bg-canvas">
        <img
          src="/home/dashboard-light.png"
          alt="PixelPilot AI dashboard with live metrics and generation overview"
          className="absolute inset-0 h-full w-full object-cover object-top dark:hidden"
        />
        <img
          src="/home/dashboard-dark.png"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 hidden h-full w-full object-cover object-top dark:block"
        />
      </div>
    </div>
  )
}

export function HomePage() {
  const { theme, toggleTheme } = useTheme()

  return (
    <div className="min-h-screen scroll-smooth bg-canvas text-foreground">
      {/* ── Navbar ── */}
      <header className="sticky top-0 z-40 border-b border-border bg-canvas/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <a href="#top" className="flex items-center gap-2.5">
            <LogoMark />
            <span className="text-sm font-bold tracking-tight sm:text-base">
              PixelPilot AI
            </span>
          </a>
          <nav className="hidden items-center gap-6 text-sm font-medium text-muted md:flex">
            <a href="#features" className="hover:text-foreground">
              Features
            </a>
            <a href="#how" className="hover:text-foreground">
              How it works
            </a>
            <a
              href="https://github.com/AyushPatel9165/PixelPilot-AI#readme"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-foreground"
            >
              Docs
              <ArrowRight aria-hidden="true" size={13} />
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
              }
              className="grid size-9 place-items-center rounded-control border border-border bg-surface text-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {theme === 'dark' ? (
                <Sun aria-hidden="true" size={16} />
              ) : (
                <Moon aria-hidden="true" size={16} />
              )}
            </button>
            <Link
              to="/dashboard"
              className="inline-flex min-h-9 items-center rounded-control bg-primary px-3.5 text-sm font-semibold text-white hover:bg-primary-hover dark:text-[#192233]"
            >
              Open Dashboard
            </Link>
          </div>
        </div>
      </header>

      <main id="top">
        {/* ── Hero ── */}
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-14 md:pt-20 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted">
              <span className="size-1.5 rounded-full bg-primary" />
              Local-first AI pipeline · v1
            </span>
            <h1 className="mt-5 text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]">
              From Figma to shipped app —{' '}
              <span className="text-primary">in one pipeline.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted sm:text-lg">
              Import your design, let AI build the design system, generate the
              full code, validate it with auto-fixing QA, then preview and
              export. Nothing leaves your machine.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to="/projects/new"
                className="inline-flex min-h-11 items-center gap-2 rounded-control bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover dark:text-[#192233]"
              >
                Start a project
                <ArrowRight aria-hidden="true" size={16} />
              </Link>
              <a
                href="#how"
                className="inline-flex min-h-11 items-center rounded-control border border-border bg-surface px-5 text-sm font-semibold text-foreground hover:bg-canvas"
              >
                See how it works
              </a>
            </div>
            <p className="mt-4 flex items-center gap-1.5 text-xs text-muted">
              <Check aria-hidden="true" size={14} className="text-success" />
              Runs locally · zero-cost storage · no third-party uploads
            </p>
          </div>
          <BrowserFrame />
        </section>

        {/* ── Features ── */}
        <section id="features" className="scroll-mt-20 border-t border-border bg-surface/50">
          <div className="mx-auto max-w-6xl px-4 py-14 md:py-20">
            <p className="text-xs font-semibold tracking-[0.12em] text-primary">
              FEATURES
            </p>
            <h2 className="mt-2 max-w-2xl text-2xl font-bold tracking-tight sm:text-3xl">
              Everything between design and deploy
            </h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <article
                  key={title}
                  className="rounded-card border border-border bg-surface p-5 shadow-card"
                >
                  <span className="grid size-9 place-items-center rounded-control bg-primary-subtle text-primary">
                    <Icon aria-hidden="true" size={17} />
                  </span>
                  <h3 className="mt-3.5 text-sm font-semibold text-foreground">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-6 text-muted">{body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ── How it works ── */}
        <section id="how" className="scroll-mt-20 border-t border-border">
          <div className="mx-auto max-w-6xl px-4 py-14 md:py-20">
            <p className="text-xs font-semibold tracking-[0.12em] text-primary">
              HOW IT WORKS
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              Six stages, one click
            </h2>
            <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {STEPS.map((step) => (
                <li
                  key={step.n}
                  className="flex gap-4 rounded-card border border-border bg-surface p-4 shadow-card"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary-subtle font-mono text-sm font-bold text-primary">
                    {step.n}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-foreground">
                      {step.title}
                    </h3>
                    <p className="mt-0.5 text-xs leading-5 text-muted">
                      {step.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Stats ── */}
        <section className="border-t border-border bg-surface/50">
          <div className="mx-auto max-w-6xl px-4 py-12 md:py-16">
            <dl className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {STATS.map((stat) => (
                <div key={stat.label}>
                  <dd className="text-3xl font-bold tracking-tight text-primary">
                    {stat.value}
                  </dd>
                  <dt className="mt-1 text-sm text-muted">{stat.label}</dt>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ── Showcase ── */}
        <section className="border-t border-border">
          <div className="mx-auto max-w-6xl px-4 py-14 md:py-20">
            <p className="text-xs font-semibold tracking-[0.12em] text-primary">
              SHOWCASE
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              Original Figma frame → running app
            </h2>
            <div className="mt-8 grid gap-5 md:grid-cols-2">
              <figure className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
                <figcaption className="flex items-center justify-between border-b border-border px-4 py-2.5 text-xs font-semibold text-muted">
                  <span>Design · Figma export</span>
                  <span className="rounded-full bg-primary-subtle px-2 py-0.5 text-[11px] text-primary">
                    Before
                  </span>
                </figcaption>
                <div className="aspect-[16/10] bg-canvas">
                  <img
                    src="/home/figma-design.png"
                    alt="Original PixelPilot dashboard frame exported from Figma"
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              </figure>
              <figure className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
                <figcaption className="flex items-center justify-between border-b border-border px-4 py-2.5 text-xs font-semibold text-muted">
                  <span>Result · generated build</span>
                  <span className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] text-green-800 dark:bg-green-950 dark:text-green-300">
                    After
                  </span>
                </figcaption>
                <div className="aspect-[16/10] bg-canvas">
                  <img
                    src="/home/dashboard-light.png"
                    alt="The same dashboard running as a generated PixelPilot build"
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              </figure>
            </div>
            <p className="mt-4 text-sm text-muted">
              Left: the frame as designed in Figma. Right: the same screen,
              generated, validated by QA and running in the browser.
            </p>
          </div>
        </section>

        {/* ── Final CTA ── */}
        <section className="border-t border-border bg-surface/50">
          <div className="mx-auto max-w-6xl px-4 py-14 md:py-20">
            <div className="rounded-card border border-primary/30 bg-primary-subtle px-6 py-10 text-center">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Ready to go from design to done?
              </h2>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted">
                Works with your existing Figma file — or start from a website
                URL and let the pipeline do the rest.
              </p>
              <Link
                to="/projects/new"
                className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-control bg-primary px-6 text-sm font-semibold text-white hover:bg-primary-hover dark:text-[#192233]"
              >
                Start your first project
                <ArrowRight aria-hidden="true" size={16} />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* ── Footer ── */}
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <div className="flex items-center gap-2.5">
              <LogoMark />
              <span className="text-sm font-bold tracking-tight">
                PixelPilot AI
              </span>
            </div>
            <p className="mt-2.5 text-sm leading-6 text-muted">
              From Figma to shipped app — in one pipeline. Local-first by
              design: your files and artifacts stay on your machine.
            </p>
          </div>
          <nav className="flex flex-wrap gap-x-10 gap-y-4 text-sm">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Product
              </p>
              <a href="#features" className="block text-foreground hover:text-primary">
                Features
              </a>
              <a href="#how" className="block text-foreground hover:text-primary">
                How it works
              </a>
              <Link to="/dashboard" className="block text-foreground hover:text-primary">
                Dashboard
              </Link>
            </div>
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Resources
              </p>
              <a
                href="https://github.com/AyushPatel9165/PixelPilot-AI#readme"
                target="_blank"
                rel="noreferrer"
                className="block text-foreground hover:text-primary"
              >
                Documentation
              </a>
              <a
                href="https://github.com/AyushPatel9165/PixelPilot-AI"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-foreground hover:text-primary"
              >
                <Github aria-hidden="true" size={15} />
                GitHub
              </a>
              <Link
                to="/projects/new"
                className="block text-foreground hover:text-primary"
              >
                New project
              </Link>
            </div>
          </nav>
        </div>
        <div className="border-t border-border">
          <p className="mx-auto max-w-6xl px-4 py-4 text-xs text-muted">
            © 2026 PixelPilot AI · Local-first by design
            <PackageCheck aria-hidden="true" size={13} className="ml-1.5 inline" />
          </p>
        </div>
      </footer>
    </div>
  )
}
