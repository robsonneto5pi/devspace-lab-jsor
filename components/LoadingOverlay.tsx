import './LoadingOverlay.css'

interface Props {
  message?: string
}

export default function LoadingOverlay({ message = 'Analyzing event…' }: Props) {
  return (
    <div className="loading-overlay" role="status" aria-live="polite">
      <div className="loading-overlay__spinner" />
      <span className="loading-overlay__label">{message}</span>
    </div>
  )
}
