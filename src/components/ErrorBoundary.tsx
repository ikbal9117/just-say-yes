import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isQuotaError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'Something unexpected happened.';
    let isQuotaError = false;

    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) {
        readable = parsed.error;
      }
    } catch {
      // Plain error message
    }

    if (readable.toLowerCase().includes('quota exceeded')) {
      isQuotaError = true;
      readable =
        'Daily database quota has been reached. Quota resets tomorrow at midnight Pacific time.';
    } else if (readable.toLowerCase().includes('permission')) {
      readable =
        'You do not have permission to access this invitation or it is no longer available.';
    }

    return {
      hasError: true,
      message: readable,
      isQuotaError,
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-[#FDFBF9] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#EFE6E2] rounded-2xl p-8 text-center">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-semibold text-[#1B1418] mb-2">
              {this.state.isQuotaError ? 'Service Limit Reached' : 'Something Went Wrong'}
            </h1>
            <p className="text-sm text-[#65565E] leading-relaxed mb-6">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
