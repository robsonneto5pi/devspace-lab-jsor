import { useState, useEffect, useCallback } from 'react'
import Editor from '@monaco-editor/react'
import { useShallow } from 'zustand/react/shallow'
import { useJSOrStore } from '../../store/useJSOrStore'
import { buildOutputJson, buildFormattedJson } from '../../utils/jsonParser'
import { headersToOutput } from '../../utils/headerNormalizer'
import './OutputPanel.css'

// ─────────────────────────────────────────────────────────────────────────────
// OutputPanel — right panel with Output and Changes tabs
// ─────────────────────────────────────────────────────────────────────────────

type Format = 'compact' | 'formatted'

function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text).catch(() => {
    const el = document.createElement('textarea')
    el.value = text
    document.body.appendChild(el)
    el.select()
    document.execCommand('copy')
    document.body.removeChild(el)
  })
}

function truncateValue(v: unknown, max = 40): string {
  const s = v === null ? 'null' : typeof v === 'object' ? JSON.stringify(v) : String(v)
  return s.length > max ? s.slice(0, max) + '…' : s
}

// ─────────────────────────────────────────────────────────────────────────────
// Keyboard shortcut hook
// ─────────────────────────────────────────────────────────────────────────────

function useKeyboardShortcuts(
  compactJson: string,
  formattedJson: string,
  setCopied: (label: string) => void,
) {
  const { revertChange, changes, setActiveRightTab } = useJSOrStore(
    useShallow((s) => ({
      revertChange: s.revertChange,
      changes: s.changes,
      setActiveRightTab: s.setActiveRightTab,
    })),
  )

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const ctrl = e.ctrlKey || e.metaKey

      // Ctrl+Shift+C → Copy Compact
      if (ctrl && e.shiftKey && e.key === 'C') {
        e.preventDefault()
        copyToClipboard(compactJson)
        setCopied('compact')
        setTimeout(() => setCopied(''), 1500)
        return
      }

      // Ctrl+Shift+F → Copy Formatted
      if (ctrl && e.shiftKey && e.key === 'F') {
        e.preventDefault()
        copyToClipboard(formattedJson)
        setCopied('formatted')
        setTimeout(() => setCopied(''), 1500)
        return
      }

      // Ctrl+Z → Revert last change (only if not inside an input/textarea)
      if (ctrl && !e.shiftKey && e.key === 'z') {
        const tag = (e.target as HTMLElement).tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA') return
        e.preventDefault()
        const last = changes[changes.length - 1]
        if (last) {
          revertChange(last.path)
          setActiveRightTab('changes')
        }
      }
    }

    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [compactJson, formattedJson, changes, revertChange, setActiveRightTab, setCopied])
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export default function OutputPanel() {
  const { parsedEvent, changes, activeRightTab, setActiveRightTab, revertChange, revertAll } =
    useJSOrStore(
      useShallow((s) => ({
        parsedEvent: s.parsedEvent,
        changes: s.changes,
        activeRightTab: s.activeRightTab,
        setActiveRightTab: s.setActiveRightTab,
        revertChange: s.revertChange,
        revertAll: s.revertAll,
      })),
    )

  const [format, setFormat] = useState<Format>('compact')
  const [copied, setCopied] = useState('')

  const compactJson = parsedEvent ? buildOutputJson(parsedEvent.fields) : ''
  const formattedJson = parsedEvent ? buildFormattedJson(parsedEvent.fields) : ''
  const headersJson = parsedEvent?.headers.length
    ? JSON.stringify(headersToOutput(parsedEvent.headers), null, 2)
    : ''

  const displayJson = format === 'compact' ? compactJson : formattedJson

  const handleCopy = useCallback((label: string, text: string) => {
    copyToClipboard(text)
    setCopied(label)
    setTimeout(() => setCopied(''), 1500)
  }, [])

  // Register global keyboard shortcuts
  useKeyboardShortcuts(compactJson, formattedJson, setCopied)

  // Close inline edits on Escape — bubble up from tree rows to here
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Let tree rows handle their own Escape; nothing needed here for now
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  return (
    <div className="output-panel">
      {/* Tab bar */}
      <div className="output-panel__tabs">
        <button
          type="button"
          className={`output-panel__tab ${activeRightTab === 'output' ? 'output-panel__tab--active' : ''}`}
          onClick={() => setActiveRightTab('output')}
        >
          Output
        </button>
        <button
          type="button"
          className={`output-panel__tab ${activeRightTab === 'changes' ? 'output-panel__tab--active' : ''}`}
          onClick={() => setActiveRightTab('changes')}
        >
          Changes
          {changes.length > 0 && (
            <span className="output-panel__tab-badge">{changes.length}</span>
          )}
        </button>
      </div>

      {/* Tab bodies */}
      <div className="output-panel__body">

        {activeRightTab === 'output' && (
          <>
            {/* Toolbar */}
            <div className="output-panel__toolbar">
              <div className="output-panel__format-toggle">
                <button
                  type="button"
                  className={`output-panel__format-btn ${format === 'compact' ? 'output-panel__format-btn--active' : ''}`}
                  onClick={() => setFormat('compact')}
                >
                  Compact
                </button>
                <button
                  type="button"
                  className={`output-panel__format-btn ${format === 'formatted' ? 'output-panel__format-btn--active' : ''}`}
                  onClick={() => setFormat('formatted')}
                >
                  Formatted
                </button>
              </div>

              <button
                type="button"
                className="output-panel__copy-btn"
                onClick={() => handleCopy('compact', compactJson)}
                title="Copy Compact JSON (Ctrl+Shift+C)"
              >
                {copied === 'compact' ? '✓ Copied' : 'Copy Compact'}
              </button>

              <button
                type="button"
                className="output-panel__copy-btn"
                onClick={() => handleCopy('formatted', formattedJson)}
                title="Copy Formatted JSON (Ctrl+Shift+F)"
              >
                {copied === 'formatted' ? '✓ Copied' : 'Copy Formatted'}
              </button>

              {headersJson && (
                <button
                  type="button"
                  className="output-panel__copy-btn"
                  onClick={() => handleCopy('headers', headersJson)}
                  title="Copy Headers JSON"
                >
                  {copied === 'headers' ? '✓ Copied' : 'Copy Headers'}
                </button>
              )}
            </div>

            {/* Monaco Editor — read-only, syntax highlighting */}
            <div className="output-panel__monaco-wrap">
              {displayJson ? (
                <Editor
                  height="100%"
                  language="json"
                  value={displayJson}
                  theme="vs-dark"
                  options={{
                    readOnly: true,
                    minimap: { enabled: false },
                    scrollBeyondLastLine: false,
                    fontSize: 12,
                    lineNumbers: 'off',
                    folding: format === 'formatted',
                    wordWrap: format === 'compact' ? 'on' : 'off',
                    renderLineHighlight: 'none',
                    overviewRulerLanes: 0,
                    hideCursorInOverviewRuler: true,
                    contextmenu: false,
                    scrollbar: {
                      verticalScrollbarSize: 6,
                      horizontalScrollbarSize: 6,
                    },
                  }}
                />
              ) : (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '100%',
                    color: 'var(--jsor-text-muted)',
                    fontStyle: 'italic',
                    fontSize: 13,
                  }}
                >
                  No event loaded
                </div>
              )}
            </div>
          </>
        )}

        {activeRightTab === 'changes' && (
          <>
            {/* Toolbar */}
            {changes.length > 0 && (
              <div className="output-panel__changes-toolbar">
                <button
                  type="button"
                  className="output-panel__revert-all-btn"
                  onClick={revertAll}
                >
                  Revert All
                </button>
              </div>
            )}

            {/* Changes list */}
            {changes.length === 0 ? (
              <div className="output-panel__empty">No changes yet</div>
            ) : (
              <div className="output-panel__changes-list">
                {changes.map((change) => (
                  <div key={change.path} className="output-panel__change-item">
                    <span className="output-panel__change-path">{change.path}</span>
                    <div className="output-panel__change-diff">
                      <span className="output-panel__change-old">
                        {truncateValue(change.oldValue)}
                      </span>
                      <span className="output-panel__change-arrow">→</span>
                      <span className="output-panel__change-new">
                        {truncateValue(change.newValue)}
                      </span>
                    </div>
                    <div className="output-panel__change-actions">
                      <button
                        type="button"
                        className="output-panel__revert-btn"
                        onClick={() => revertChange(change.path)}
                      >
                        Revert
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

      </div>
    </div>
  )
}
