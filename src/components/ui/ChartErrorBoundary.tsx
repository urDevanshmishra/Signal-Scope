import { Component, type ReactNode } from 'react';

export interface ChartErrorBoundaryProps {
  children: ReactNode;
  title?: string;
  detail?: string;
}

interface ChartErrorBoundaryState {
  hasError: boolean;
}

/**
 * Reusable lightweight error boundary protecting individual Chart.js canvases.
 * Prevents rendering failures from crashing sibling workspaces or exposing stack traces.
 */
export class ChartErrorBoundary extends Component<
  ChartErrorBoundaryProps,
  ChartErrorBoundaryState
> {
  state: ChartErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ChartErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="lab-chart-state lab-chart-state-error" role="alert">
          <p>{this.props.title ?? 'Unable to initialize the waveform chart.'}</p>
          <p className="lab-chart-state-detail">
            {this.props.detail ??
              'Check that your browser supports HTML5 Canvas rendering and try refreshing the page.'}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
