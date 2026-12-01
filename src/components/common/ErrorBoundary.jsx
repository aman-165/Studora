import { Component } from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { APP_CONFIG, ROUTES } from '@/lib/constants';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    if (import.meta.env.DEV) {
      // eslint-disable-next-line no-console
      console.error('STUDORA ErrorBoundary caught:', error, errorInfo);
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-bg px-4 py-12 text-text">
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 text-center shadow-sm sm:p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-danger-soft text-danger">
              <AlertTriangle className="h-6 w-6" />
            </div>

            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-danger">
              {APP_CONFIG.name} Recovery
            </p>
            <h1 className="mt-1.5 font-display text-xl font-bold text-primary">
              Something unexpected happened
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-text-secondary">
              Your saved study data is safe. Try recovering this view or reload
              the page to continue.
            </p>

            {import.meta.env.DEV && this.state.error?.message && (
              <pre className="mt-4 max-h-28 overflow-auto rounded-lg border border-border bg-bg p-2.5 text-left font-mono text-[11px] text-danger">
                {this.state.error.message}
              </pre>
            )}

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <Button
                variant="accent"
                leftIcon={RefreshCw}
                onClick={this.handleReset}
              >
                Try Again
              </Button>
              <Button
                variant="outline"
                leftIcon={Home}
                onClick={() => {
                  window.location.assign(ROUTES.LANDING);
                }}
              >
                Go Home
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
