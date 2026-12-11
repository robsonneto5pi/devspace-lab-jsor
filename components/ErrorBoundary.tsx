import { Component, ReactNode, ErrorInfo } from 'react'

// ─────────────────────────────────────────────────────────────────────────────
// ErrorBoundary
// Catches render errors in child trees and shows a recovery UI.
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  children: ReactNode
  /** Optional label shown in the error UI (e.g. "Tree View") */
  label?: string
}

interface State {
  hasError: boolean
  error: Error | null
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[JSOr ErrorBoundary${this.props.label ? ` — ${this.props.label}` : ''}]`, error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            gap: 12,
            padding: 24,
            textAlign: 'center',
          }}
        >
          <span style={{ fontSize: 28 }}>⚠</span>
          <p style={{ margin: 0, color: 'var(--jsor-text-secondary)', fontWeight: 600 }}>
            {this.props.label ? `${this.props.label} crashed` : 'Something went wrong'}
          </p>
          <p style={{ margin: 0, fontSize: 12, color: 'var(--jsor-text-muted)', fontFamily: 'var(--jsor-font-mono)' }}>
            {this.state.error?.message ?? 'Unknown error'}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, error: null })}
            style={{
              background: 'var(--jsor-accent)',
              color: '#fff',
              border: 'none',
              borderRadius: 'var(--jsor-radius-md)',
              padding: '5px 16px',
              cursor: 'pointer',
              fontFamily: 'inherit',
              fontSize: 13,
            }}
          >
            Try again
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
