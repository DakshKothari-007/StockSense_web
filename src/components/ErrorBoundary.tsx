import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { BoldButton, BoldCard } from './index'

interface ErrorBoundaryProps {
  children: ReactNode
  title?: string
  resetKey?: string
}

interface ErrorBoundaryState {
  hasError: boolean
  errorMessage: string | null
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected error occurred.',
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('StockSense UI ErrorBoundary caught an error:', error, info.componentStack)
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: null })
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    return (
      <div className="mx-auto flex min-h-[280px] max-w-lg items-center justify-center p-4">
        <BoldCard className="w-full space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[var(--ss-border)] bg-[#E5484D] text-white">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-[var(--ss-ink)]">
              {this.props.title || 'Something went wrong'}
            </h2>
            <p className="text-xs text-[var(--ss-muted)]">
              We hit an unexpected display error. Reload to continue safely.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <BoldButton
              size="sm"
              leftIcon={<RefreshCw className="h-4 w-4" />}
              onClick={() => window.location.reload()}
            >
              Reload
            </BoldButton>
          </div>
        </BoldCard>
      </div>
    )
  }
}
