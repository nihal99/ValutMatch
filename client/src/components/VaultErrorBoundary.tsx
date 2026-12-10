import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface VaultErrorBoundaryProps {
  children: ReactNode;
}

interface VaultErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Top-level React Error Boundary preventing unhandled UI exceptions from blanking the screen.
 */
export class VaultErrorBoundary extends Component<
  VaultErrorBoundaryProps,
  VaultErrorBoundaryState
> {
  state: VaultErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): VaultErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected interface error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[VaultErrorBoundary]', error, info);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="min-h-screen bg-[#070B14] text-slate-100 flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full rounded-2xl border border-rose-500/40 bg-[#0F172A] p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3 text-rose-300">
              <AlertTriangle className="h-6 w-6 shrink-0" aria-hidden="true" />
              <h1 className="text-lg font-semibold text-slate-100">
                VaultMatch Interface Recovery
              </h1>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reload Vault View
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
