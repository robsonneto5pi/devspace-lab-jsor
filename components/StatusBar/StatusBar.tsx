import { useShallow } from 'zustand/react/shallow'
import { useJSOrStore } from '../../store/useJSOrStore'
import './StatusBar.css'

// ─────────────────────────────────────────────────────────────────────────────
// StatusBar
// Bottom bar showing selected path, change count, and field stats.
// ─────────────────────────────────────────────────────────────────────────────

function countLeaves(fields: import('../../types').FieldNode[]): number {
  let count = 0
  for (const node of fields) {
    if (node.children) {
      count += countLeaves(node.children)
    } else {
      count++
    }
  }
  return count
}

export default function StatusBar() {
  const { selectedPath, changes, parsedEvent } = useJSOrStore(
    useShallow((s) => ({
      selectedPath: s.selectedPath,
      changes: s.changes,
      parsedEvent: s.parsedEvent,
    })),
  )

  const fieldCount = parsedEvent ? countLeaves(parsedEvent.fields) : 0
  const changeCount = changes.length

  return (
    <div className="statusbar">
      {/* Selected path */}
      <span className="statusbar__path">
        {selectedPath ?? 'No field selected'}
      </span>

      <span className="statusbar__dot" />

      {/* Change count */}
      {changeCount > 0 ? (
        <span className="statusbar__item statusbar__changes">
          {changeCount} {changeCount === 1 ? 'change' : 'changes'}
        </span>
      ) : (
        <span className="statusbar__item">No changes</span>
      )}

      <span className="statusbar__dot" />

      {/* Field count */}
      <span className="statusbar__item">
        {fieldCount} {fieldCount === 1 ? 'field' : 'fields'}
      </span>
    </div>
  )
}
