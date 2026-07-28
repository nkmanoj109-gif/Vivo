// @ts-nocheck
import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
    this.setState({
      error,
      errorInfo
    });
  }

  private handleSelfRepair = () => {
    try {
      localStorage.removeItem('prosper_state');
      localStorage.clear();
      sessionStorage.clear();
      window.location.href = '/';
    } catch (e) {
      console.error(e);
      window.location.reload();
    }
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 font-sans">
          <div className="w-full max-w-xl bg-white rounded-3xl shadow-xl p-8 border border-red-100 text-center space-y-6">
            <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto text-3xl font-bold">
              !
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-black text-slate-800 tracking-tight">Application Interface Alert</h1>
              <p className="text-sm text-slate-500 font-medium leading-relaxed">
                A localized interface exception was captured in the rendering pipeline. This is usually caused by cache desynchronization.
              </p>
            </div>

            <div className="text-left bg-slate-50 p-4 rounded-2xl border border-slate-100 max-h-48 overflow-y-auto">
              <code className="text-[11px] font-mono text-red-600 block whitespace-pre-wrap break-all leading-tight">
                {this.state.error && this.state.error.toString()}
                {this.state.errorInfo?.componentStack}
              </code>
            </div>

            <div className="pt-2 flex flex-col gap-3">
              <button
                onClick={this.handleSelfRepair}
                className="w-full py-4 px-6 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-lg shadow-blue-500/20 hover:scale-[1.01] active:scale-95 transition-all cursor-pointer"
              >
                Clear Local Cache & Self-Repair App
              </button>
              
              <button
                onClick={() => window.location.reload()}
                className="w-full py-4 px-6 bg-slate-100 hover:bg-slate-205 text-slate-700 font-bold text-xs uppercase tracking-wider rounded-2xl transition-all cursor-pointer"
              >
                Attempt Direct Soft Reload
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
