export type WorkflowStage = 'analysis' | 'design-system' | 'figma' | 'code'
export type MetricIcon = 'projects' | 'websites' | 'screenshots' | 'devices'

export interface DashboardMetric {
  label: string
  value: number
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

