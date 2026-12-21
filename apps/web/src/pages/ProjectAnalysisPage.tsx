import { useEffect, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { useLocation, useOutletContext } from 'react-router-dom'
import { AnalysisSectionGrid } from '../components/analysis/AnalysisSectionGrid'
import { AnalysisStatusPanel } from '../components/analysis/AnalysisStatusPanel'
import { ProjectSummaryCard } from '../components/analysis/ProjectSummaryCard'
import type {
  AnalysisDemoOutcome,
  AnalysisWorkflowStatus,
} from '../types/analysis'
import type { ProjectWorkspace } from '../types/project'
import { isProjectCreatedLocationState } from '../types/project'

interface WorkflowState {
  projectId: string
  status: AnalysisWorkflowStatus
  progress: number
  outcome: AnalysisDemoOutcome
}

export function ProjectAnalysisPage() {
  const project = useOutletContext<ProjectWorkspace>()
  const { state: navigationState } = useLocation()
  const createdInThisNavigation =
    isProjectCreatedLocationState(navigationState) &&
    navigationState.projectName === project.name
  const [workflow, setWorkflow] = useState<WorkflowState>({
    projectId: project.id,
    status: 'not-started',
    progress: 0,
    outcome: 'completed',
  })

  const currentWorkflow = workflow.projectId === project.id
    ? workflow
    : {
        projectId: project.id,
        status: 'not-started' as const,
        progress: 0,
        outcome: 'completed' as const,
      }

  useEffect(() => {
    if (currentWorkflow.status !== 'analyzing') {
      return
    }

    const finalStatus = currentWorkflow.outcome
    let progress = 0
    const timer = window.setInterval(() => {
      progress = Math.min(progress + 20, 100)
      setWorkflow((current) => {
        if (current.projectId !== project.id || current.status !== 'analyzing') {
          return current
        }

        return {
          ...current,
          progress,
          status: progress === 100 ? finalStatus : current.status,
        }
      })
    }, 220)

    return () => window.clearInterval(timer)
  }, [currentWorkflow.outcome, currentWorkflow.status, project.id])

  function prepareDemo() {
    setWorkflow({
      projectId: project.id,
      status: 'ready',
      progress: 0,
      outcome: 'completed',
    })
  }

  function startDemo(outcome: AnalysisDemoOutcome) {
    setWorkflow({
      projectId: project.id,
      status: 'analyzing',
      progress: 0,
      outcome,
    })
  }

  return (
    <div className="space-y-5">
      {createdInThisNavigation && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-3 rounded-control border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200"
        >
          <CheckCircle2 aria-hidden="true" size={18} className="mt-0.5 shrink-0" />
          <p>
            <span className="font-semibold">{project.name}</span> was saved to the project database.
            Website analysis has not started.
          </p>
        </div>
      )}

      <header>
        <p className="text-xs font-semibold tracking-[0.12em] text-primary">
          PROJECT WORKFLOW / WEBSITE ANALYSIS
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Website Analysis
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          Review the saved project setup and preview the analysis workspace. No website is being inspected in this phase.
        </p>
      </header>

      <div className="rounded-control border border-primary/30 bg-primary-subtle px-4 py-3">
        <p className="text-xs font-bold tracking-wide text-foreground">PROTOTYPE · NO LIVE ANALYSIS</p>
        <p className="mt-1 text-xs leading-5 text-muted">
          Workflow progress is simulated locally. Any completed sections are clearly marked DEMO and are not findings about this project.
        </p>
      </div>

      <ProjectSummaryCard project={project} />

      <AnalysisStatusPanel
        status={currentWorkflow.status}
        progress={currentWorkflow.progress}
        onPrepare={prepareDemo}
        onRunDemo={() => startDemo('completed')}
        onPreviewFailure={() => startDemo('failed')}
        onRetry={() => startDemo('completed')}
      />

      <AnalysisSectionGrid completed={currentWorkflow.status === 'completed'} />
    </div>
  )
}
