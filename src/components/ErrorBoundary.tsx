import React from "react";

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || "Unexpected application error." };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0E14] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#121722] border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-xl font-semibold text-white">Something interrupted this session</h2>
            <p className="text-sm text-slate-400 break-words font-mono">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-amber-400 text-slate-950 rounded-lg hover:bg-amber-300 transition-colors"
            >
              Reload G Hub
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
