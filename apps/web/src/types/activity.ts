export type ActivityStage =
  | 'project'
  | 'analysis'
  | 'design-system'
  | 'code'
  | 'qa'

export type ActivityStatus = 'info' | 'success' | 'error'

export interface ApiActivityEvent {
  id: string
  stage: ActivityStage
  event: string
  status: ActivityStatus
  message: string
  at: string
}

export interface ApiActivityFeed {
  project_id: string
  events: ApiActivityEvent[]
  total: number
}
