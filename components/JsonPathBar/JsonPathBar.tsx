import { useShallow } from 'zustand/react/shallow'
import { useJSOrStore } from '../../store/useJSOrStore'
import './JsonPathBar.css'

// ─────────────────────────────────────────────────────────────────────────────
// JsonPathBar
// Displays the JSON path of the selected field as clickable breadcrumb segments.
// ─────────────────────────────────────────────────────────────────────────────

export default function JsonPathBar() {
  const { selectedPath, changes, setSelectedPath, toggleExpanded } = useJSOrStore(
    useShallow((s) => ({
      selectedPath: s.selectedPath,
      changes: s.changes,
      setSelectedPath: s.setSelectedPath,
      toggleExpanded: s.toggleExpanded,
    })),
  )

  const isModified = selectedPath
    ? changes.some((c) => c.path === selectedPath)
    : false

  if (!selectedPath) {
    return (
      <div className="pathbar">
        <span className="pathbar__empty">No field selected</span>
      </div>
    )
  }

  // Build breadcrumb segments from the path
  // e.g. "$.payload.customer.id" → ["$", "payload", "customer", "id"]
  const segments = selectedPath.split('.').filter(Boolean)

  const handleSegmentClick = (idx: number) => {
    // Navigate to the ancestor path
    const ancestorPath = segments.slice(0, idx + 1).join('.')
    setSelectedPath(ancestorPath)
    // Expand up to this ancestor
    for (let i = 1; i <= idx; i++) {
      toggleExpanded(segments.slice(0, i + 1).join('.'))
    }
  }

  return (
    <div className={`pathbar ${isModified ? 'pathbar--modified' : ''}`}>
      {segments.map((seg, idx) => {
        const isLast = idx === segments.length - 1
        return (
          <span key={idx} style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            {idx > 0 && <span className="pathbar__sep">.</span>}
            <span
              className={`pathbar__segment ${isLast ? 'pathbar__segment--last' : ''}`}
              onClick={() => !isLast && handleSegmentClick(idx)}
            >
              {seg}
            </span>
          </span>
        )
      })}
    </div>
  )
}
