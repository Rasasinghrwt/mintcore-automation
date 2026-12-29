import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Trash2 } from 'lucide-react';
import { clearAllStorage } from '../core/safeStorage';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Unexpected rendering error',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('MINTCORE ErrorBoundary caught:', error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetStorage = () => {
    clearAllStorage();
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#0B1120] text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-red-500/30 bg-[#111C2E] p-6 space-y-4">
          <div className="flex items-center gap-3 text-red-400">
            <AlertTriangle className="h-6 w-6 shrink-0" />
            <h1 className="text-lg font-semibold">Application Error</h1>
          </div>
          <p className="text-sm text-slate-300">
            MINTCORE AUTOMATION encountered an unexpected error and could not render this view.
          </p>
          <pre className="rounded-xl bg-[#0B1120] border border-slate-800 p-3 text-xs text-red-300 overflow-x-auto">
            {this.state.errorMessage}
          </pre>
          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition"
            >
              <RotateCcw className="h-4 w-4" />
              Reload App
            </button>
            <button
              type="button"
              onClick={this.handleResetStorage}
              className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm font-semibold text-red-300 hover:bg-red-500/20 transition"
            >
              <Trash2 className="h-4 w-4" />
              Reset Corrupted Storage
            </button>
          </div>
        </div>
      </div>
    );
  }
}
