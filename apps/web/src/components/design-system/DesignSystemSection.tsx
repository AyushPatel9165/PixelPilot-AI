import type { ReactNode } from 'react'

interface DesignSystemSectionProps {
  id: string
  title: string
  description: string
  className?: string
  children: ReactNode
}

export function DesignSystemSection({
  id,
  title,
  description,
  className = '',
  children,
}: DesignSystemSectionProps) {
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className={`min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5 ${className}`}
    >
      <header className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 id={`${id}-heading`} className="text-base font-semibold text-foreground">
            {title}
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted">{description}</p>
        </div>
        <span className="w-fit shrink-0 rounded-full bg-primary-subtle px-2.5 py-1 text-[10px] font-bold tracking-[0.12em] text-foreground">
          DEMO
        </span>
      </header>
      {children}
    </section>
  )
}
