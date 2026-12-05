import React from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error.',
    };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#F7F5F0] text-[#14181F] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-[24px] bg-white border border-[#DDD7C9] p-8 text-center shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-extrabold">Something went wrong</h1>
          <p className="text-sm text-[#5A6270] leading-relaxed">
            Vibely hit an unexpected issue while rendering this screen. Your tickets and server
            reservations are safe.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0A5C46] text-white text-sm font-bold hover:bg-[#074635] min-h-[44px] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Reload app
            </button>
            <button
              type="button"
              onClick={() => {
                window.history.pushState({}, '', '/demo');
                window.location.reload();
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl border border-[#DDD7C9] bg-white text-[#14181F] text-sm font-semibold hover:border-[#0A5C46] min-h-[44px] cursor-pointer"
            >
              <Home className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
              Go to storefront
            </button>
          </div>
        </div>
      </div>
    );
  }
}
