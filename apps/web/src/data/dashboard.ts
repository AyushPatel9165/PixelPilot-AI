export type MetricIcon =
  | 'projects'
  | 'websites'
  | 'screenshots'
  | 'devices'
  | 'analyses'
  | 'manifests'
  | 'code'
  | 'qa'

export interface DashboardMetric {
  label: string
  value: number | string
  detail: string
  icon: MetricIcon
}

