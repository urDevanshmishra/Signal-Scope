import { Component, type ReactNode } from 'react';

export interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

/**
 * Lightweight top-level error boundary preventing uncaught React render errors
 * from showing a blank screen or exposing stack traces to users.
 */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="app-shell">
          <main className="lab-workspace-main">
            <div className="content-container">
              <div className="lab-wave-card lab-chart-state lab-chart-state-error" role="alert">
                <h1 className="lab-info-heading">Something went wrong</h1>
                <p className="lab-chart-state-detail">
                  SignalScope encountered an unexpected rendering error. Reload the page to continue.
                </p>
                <button
                  type="button"
                  className="lab-eq-submit-btn"
                  onClick={this.handleReload}
                >
                  Reload Application
                </button>
              </div>
            </div>
          </main>
        </div>
      );
    }
    return this.props.children;
  }
}
