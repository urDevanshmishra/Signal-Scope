import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppErrorBoundary } from './components/ui/AppErrorBoundary';
import { LandingPage } from './pages/LandingPage';

const LabPage = lazy(() => import('./pages/LabPage').then((module) => ({ default: module.LabPage })));

function LabRouteFallback() {
  return (
    <div className="app-shell">
      <main className="lab-workspace-main">
        <div className="content-container">
          <div className="lab-wave-card lab-chart-state" role="status" aria-live="polite">
            <p>Loading laboratory…</p>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route
            path="/lab"
            element={
              <Suspense fallback={<LabRouteFallback />}>
                <LabPage />
              </Suspense>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppErrorBoundary>
  );
}

