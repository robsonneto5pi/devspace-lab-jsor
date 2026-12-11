import { useEffect } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useJSOrStore } from '../../store/useJSOrStore'
import Sidebar from '../Sidebar'
import HomologationBanner from '../HomologationBanner'
import JsonPathBar from '../JsonPathBar'
import TreeView from '../TreeView'
import StatusBar from '../StatusBar'
import OutputPanel from '../OutputPanel'
import ErrorBoundary from '../ErrorBoundary'
import './Workspace.css'

// ─────────────────────────────────────────────────────────────────────────────
// Workspace — three-panel layout
// Left: Sidebar  |  Center: Banner + PathBar + TreeView + StatusBar  |  Right: OutputPanel
// ─────────────────────────────────────────────────────────────────────────────

export default function Workspace() {
  const { clearEvent, rawJson, setSelectedPath } = useJSOrStore(
    useShallow((s) => ({
      clearEvent: s.clearEvent,
      rawJson: s.rawJson,
      setSelectedPath: s.setSelectedPath,
    })),
  )

  // Escape → deselect the current field (when not inside an input)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      setSelectedPath(null)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [setSelectedPath])

  // Brief preview of the event for the top bar
  const eventPreview = rawJson ? rawJson.slice(0, 55) + (rawJson.length > 55 ? '…' : '') : ''

  return (
    <div className="workspace">

      {/* Top bar */}
      <header className="workspace__topbar">
        <span className="workspace__topbar-logo">JSOr</span>
        <span className="workspace__topbar-sep">/</span>
        <span className="workspace__topbar-event" title={rawJson}>{eventPreview}</span>
        <div className="workspace__topbar-actions">
          <button
            type="button"
            className="workspace__topbar-btn"
            onClick={clearEvent}
            title="Return to landing screen"
          >
            ← New Event
          </button>
        </div>
      </header>

      {/* Left — Sidebar */}
      <aside className="workspace__sidebar">
        <ErrorBoundary label="Sidebar">
          <Sidebar />
        </ErrorBoundary>
      </aside>

      {/* Center — tree area */}
      <main className="workspace__center">
        <ErrorBoundary label="Homologation Banner">
          <HomologationBanner />
        </ErrorBoundary>
        <JsonPathBar />

        <ErrorBoundary label="Tree View">
          <TreeView />
        </ErrorBoundary>

        <StatusBar />
      </main>

      {/* Right — output + changes */}
      <aside className="workspace__output">
        <ErrorBoundary label="Output Panel">
          <OutputPanel />
        </ErrorBoundary>
      </aside>

    </div>
  )
}
