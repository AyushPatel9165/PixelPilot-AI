export type AnalysisWorkflowStatus =
  | 'not-started'
  | 'ready'
  | 'analyzing'
  | 'completed'
  | 'failed'

export type AnalysisDemoOutcome = 'completed' | 'failed'

export type AnalysisSectionId =
  | 'overview'
  | 'structure'
  | 'navigation'
  | 'palette'
  | 'typography'
  | 'layout'
  | 'components'
  | 'responsive'
  | 'interactions'

export interface AnalysisDemoColor {
  name: string
  value: string
}

export interface AnalysisDemoSection {
  id: AnalysisSectionId
  title: string
  summary: string
  details: string[]
  colors?: AnalysisDemoColor[]
}
