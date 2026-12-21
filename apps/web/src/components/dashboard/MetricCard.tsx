import {
  Code2,
  FileImage,
  FolderKanban,
  Globe2,
  MonitorSmartphone,
  Palette,
  Search,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'
import type { DashboardMetric, MetricIcon } from '../../data/dashboard'

const metricIcons: Record<MetricIcon, LucideIcon> = {
  projects: FolderKanban,
  websites: Globe2,
  screenshots: FileImage,
  devices: MonitorSmartphone,
  analyses: Search,
  manifests: Palette,
  code: Code2,
  qa: ShieldCheck,
}

export function MetricCard({ metric }: { metric: DashboardMetric }) {
  const Icon = metricIcons[metric.icon]

  return (
    <article className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-muted">{metric.label}</h2>
        <span className="grid size-8 shrink-0 place-items-center rounded-control bg-primary-subtle text-primary">
          <Icon aria-hidden="true" size={16} />
        </span>
      </div>
      <p className="mt-4 text-3xl font-bold tracking-tight text-foreground">{metric.value}</p>
      <p className="mt-1 text-xs text-muted">{metric.detail}</p>
    </article>
  )
}
