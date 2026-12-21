export type WorkflowStage = 'analysis' | 'design-system' | 'figma' | 'code'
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

export interface DashboardActivity {
  id: string
  title: string
  projectName: string
  occurredAt: string
  tone: 'primary' | 'success' | 'warning'
}

