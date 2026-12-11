import { useState, useRef, KeyboardEvent } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useJSOrStore } from '../../store/useJSOrStore'
import type { HeaderEntry } from '../../types'
import './HeadersView.css'

// ─────────────────────────────────────────────────────────────────────────────
// HeaderRow — one editable header entry
// ─────────────────────────────────────────────────────────────────────────────

interface HeaderRowProps {
  header: HeaderEntry
}

function HeaderRow({ header }: HeaderRowProps) {
  const [editing, setEditing] = useState(false)
  const [editValue, setEditValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const { editHeader, revertHeader } = useJSOrStore(
    useShallow((s) => ({
      editHeader: s.editHeader,
      revertHeader: s.revertHeader,
    })),
  )

  const wasBase64 = header.displayValue !== header.rawValue

  const startEdit = () => {
    setEditValue(header.displayValue)
    setEditing(true)
    requestAnimationFrame(() => inputRef.current?.select())
  }

  const commitEdit = () => {
    setEditing(false)
    if (editValue !== header.displayValue) {
      editHeader(header.key, editValue)
    }
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') { e.preventDefault(); commitEdit() }
    if (e.key === 'Escape') { e.preventDefault(); setEditing(false) }
  }

  return (
    <div className={`headers-view__row ${header.isModified ? 'headers-view__row--modified' : ''}`}>
      {/* Key */}
      <span className="headers-view__key" title={header.key}>
        {header.key}
        {wasBase64 && (
          <span className="headers-view__b64-badge" title="Value was base64-decoded">b64</span>
        )}
      </span>

      {/* = separator */}
      <span className="headers-view__eq">=</span>

      {/* Value / inline edit */}
      {editing ? (
        <input
          ref={inputRef}
          className="headers-view__input"
          value={editValue}
          autoFocus
          onChange={(e) => setEditValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={commitEdit}
        />
      ) : (
        <span
          className="headers-view__value"
          onClick={startEdit}
          onDoubleClick={startEdit}
          title={header.displayValue}
        >
          {header.displayValue}
        </span>
      )}

      {/* Revert button — only when modified */}
      <div className="headers-view__actions">
        {header.isModified && (
          <button
            type="button"
            className="headers-view__btn"
            onClick={() => revertHeader(header.key)}
            title="Revert to original value"
          >
            Revert
          </button>
        )}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// HeadersView
// ─────────────────────────────────────────────────────────────────────────────

export default function HeadersView() {
  const headers = useJSOrStore((s) => s.parsedEvent?.headers ?? [])

  if (headers.length === 0) {
    return (
      <div className="headers-view">
        <div className="headers-view__empty">No headers for this event</div>
      </div>
    )
  }

  return (
    <div className="headers-view">
      <div className="headers-view__toolbar">
        <span className="headers-view__title">
          Kafka Headers ({headers.length})
        </span>
      </div>
      <div className="headers-view__grid">
        {headers.map((header) => (
          <HeaderRow key={header.key} header={header} />
        ))}
      </div>
    </div>
  )
}
