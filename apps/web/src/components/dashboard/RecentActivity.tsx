import { Activity, Check, CircleAlert, type LucideIcon } from 'lucide-react'
import type { DashboardActivity } from '../../data/dashboard'

const activityIcons: Record<DashboardActivity['tone'], LucideIcon> = {
  primary: Activity,
  success: Check,
  warning: CircleAlert,
}

const activityToneStyles: Record<DashboardActivity['tone'], string> = {
  primary: 'bg-primary-subtle text-primary',
  success: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  warning: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
}

export function RecentActivity({ activities }: { activities: DashboardActivity[] }) {
  if (activities.length === 0) {
    return <p className="rounded-control bg-canvas px-4 py-6 text-center text-sm text-muted">Activity tracking is not available yet.</p>
  }

  return (
    <ul className="space-y-5">
      {activities.map((item) => {
        const Icon = activityIcons[item.tone]
        return (
          <li key={item.id} className="flex min-w-0 gap-3">
            <span className={`grid size-8 shrink-0 place-items-center rounded-full ${activityToneStyles[item.tone]}`}>
              <Icon aria-hidden="true" size={15} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium leading-5 text-foreground">{item.title}</p>
              <p className="mt-1 truncate text-xs text-muted">{item.projectName}</p>
              <p className="mt-1 text-[11px] text-muted">{item.occurredAt}</p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
