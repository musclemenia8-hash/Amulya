import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Amulya Clothing ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#E8DCC7] text-[#49352F]">
          <div className="max-w-md w-full cream-surface border hairline-rose rounded-2xl p-8 text-center">
            <h1 className="font-serif text-3xl font-semibold mb-3">Something paused briefly</h1>
            <p className="text-base text-[#6C534A] mb-6">
              We could not complete this view right now. Please refresh to return to Amulya Clothing.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="gloss-rose px-6 py-3 rounded-xl text-[#34231E] font-medium cursor-pointer"
            >
              Reload Storefront
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
