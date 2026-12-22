import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AgentPage } from './pages/AgentPage'
import { AppShell } from './components/layout/AppShell'
import { CreateProjectPage } from './pages/CreateProjectPage'
import { DashboardPage } from './pages/DashboardPage'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { ProjectAnalysisPage } from './pages/ProjectAnalysisPage'
import { ProjectCodeGenerationPage } from './pages/ProjectCodeGenerationPage'
import { ProjectQaPage } from './pages/ProjectQaPage'
import { ProjectPreviewPage } from './pages/ProjectPreviewPage'
import { ProjectActivityPage } from './pages/ProjectActivityPage'
import { ProjectExportPage } from './pages/ProjectExportPage'
import { ProjectDesignSystemPage } from './pages/ProjectDesignSystemPage'
import { ProjectFigmaPage } from './pages/ProjectFigmaPage'
import { ProjectOverviewPage } from './pages/ProjectOverviewPage'
import { ProjectWorkspaceLayout } from './pages/ProjectWorkspaceLayout'
import { ThemeProvider } from './providers/ThemeProvider'

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          {/* Marketing home sits outside the app shell (no sidebar). */}
          <Route path="/" element={<HomePage />} />
          <Route element={<AppShell />}>
            <Route path="dashboard" element={<DashboardPage />} />
          <Route path="agent" element={<AgentPage />} />
            <Route path="projects/new" element={<CreateProjectPage />} />
            <Route path="projects/:projectId" element={<ProjectWorkspaceLayout />}>
              <Route index element={<ProjectOverviewPage />} />
              <Route path="analysis" element={<ProjectAnalysisPage />} />
              <Route path="design-system" element={<ProjectDesignSystemPage />} />
              <Route path="figma" element={<ProjectFigmaPage />} />
              <Route
                path="code"
                element={<ProjectCodeGenerationPage />}
              />
              <Route path="qa" element={<ProjectQaPage />} />
              <Route path="preview" element={<ProjectPreviewPage />} />
              <Route path="activity" element={<ProjectActivityPage />} />
              <Route path="export" element={<ProjectExportPage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  )
}
