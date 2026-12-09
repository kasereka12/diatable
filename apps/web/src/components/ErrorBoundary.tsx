import { reportError } from '../lib/monitoring'
import i18n from 'i18next'
import { Component, type ReactNode, type ErrorInfo } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, RefreshCw, Home } from 'lucide-react'

interface Props  { children: ReactNode }
interface State  { hasError: boolean; error: Error | null }

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error(error, errorInfo.componentStack)
    reportError(error, { componentStack: errorInfo.componentStack })
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-cream flex items-center justify-center px-6">
          <div className="text-center max-w-md">
            <div className="w-20 h-20 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-6">
              <AlertTriangle size={40} className="text-red-400" />
            </div>
            <h1 className="font-serif text-2xl font-bold text-dark mb-3">
              {i18n.t('w.errorBoundary.k1')}
            </h1>
            <p className="text-muted text-sm mb-8 leading-relaxed">
              {i18n.t('w.errorBoundary.k2')}
            </p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => {
                  this.setState({ hasError: false, error: null })
                  window.location.reload()
                }}
                className="btn btn-gold text-sm flex items-center gap-2"
              >
                <RefreshCw size={16} /> {i18n.t('w.errorBoundary.k3')}
              </button>
              <Link to="/" className="btn btn-dark text-sm flex items-center gap-2">
                <Home size={16} /> {i18n.t('w.errorBoundary.k4')}
              </Link>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
