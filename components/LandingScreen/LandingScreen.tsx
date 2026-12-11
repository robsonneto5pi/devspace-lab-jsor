import { useState, useCallback, useRef, DragEvent, ChangeEvent } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useJSOrStore } from '../../store/useJSOrStore'
import { parseJson } from '../../utils/jsonParser'
import { parseHeaders } from '../../utils/headerNormalizer'
import { findMatchingProfile } from '../../utils/profileMatcher'
import LoadingOverlay from '../LoadingOverlay'
import type { RecentEvent } from '../../types'
import { v4 as uuidv4 } from 'uuid'
import './LandingScreen.css'

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export default function LandingScreen() {
  const [jsonText, setJsonText] = useState('')
  const [headersText, setHeadersText] = useState('')
  const [headersOpen, setHeadersOpen] = useState(false)
  const [jsonError, setJsonError] = useState<string | null>(null)
  const [headersError, setHeadersError] = useState<string | null>(null)
  const [isDragOver, setIsDragOver] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)

  const jsonTextareaRef = useRef<HTMLTextAreaElement>(null)

  const { setEvent, addRecentEvent, clearRecentEvents, recentEvents, profiles } =
    useJSOrStore(
      useShallow((s) => ({
        setEvent: s.setEvent,
        addRecentEvent: s.addRecentEvent,
        clearRecentEvents: s.clearRecentEvents,
        recentEvents: s.recentEvents,
        profiles: s.profiles,
      })),
    )

  // ── Analyze ───────────────────────────────────────────────────────────────

  const analyze = useCallback(
    (rawJson: string, rawHeaders: string) => {
      setJsonError(null)
      setHeadersError(null)
      setIsAnalyzing(true)

      // Use a microtask to let the loading overlay paint before heavy parse
      setTimeout(() => {
        const jsonResult = parseJson(rawJson)
        if (!jsonResult.ok) {
          setJsonError(jsonResult.error)
          setIsAnalyzing(false)
          return
        }

        const headersResult = parseHeaders(rawHeaders)
        if (!headersResult.ok) {
          setHeadersError(headersResult.error)
          setHeadersOpen(true)
          setIsAnalyzing(false)
          return
        }

        const event = { ...jsonResult.event, headers: headersResult.headers }

        // Profile suggestion — stored separately, surfaced via store after transition
        const match = findMatchingProfile(event.fingerprint, profiles)
        if (match) {
          useJSOrStore.getState().setActiveProfile(match.id)
        }

        // Persist to recent events
        const recent: RecentEvent = {
          id: uuidv4(),
          rawJson,
          rawHeaders,
          timestamp: Date.now(),
          preview: rawJson.slice(0, 60),
        }
        addRecentEvent(recent)

        setIsAnalyzing(false)
        setEvent(rawJson, rawHeaders, event)
      }, 0)
    },
    [setEvent, addRecentEvent, profiles],
  )

  const handleAnalyzeClick = () => {
    analyze(jsonText.trim(), headersText.trim())
  }

  // ── Drag & drop ───────────────────────────────────────────────────────────

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragOver(true)
  }

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    // Only clear if leaving the whole drop zone (not a child)
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragOver(false)
    }
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragOver(false)

    const files = Array.from(e.dataTransfer.files)
    let jsonFile: File | undefined
    let headersFile: File | undefined

    for (const file of files) {
      if (file.name.endsWith('.headers.json') || file.name.endsWith('.header.json')) {
        headersFile = file
      } else if (file.name.endsWith('.json')) {
        jsonFile = file
      }
    }

    const reads: Promise<void>[] = []

    if (jsonFile) {
      reads.push(
        jsonFile.text().then((text) => setJsonText(text)),
      )
    }
    if (headersFile) {
      reads.push(
        headersFile.text().then((text) => {
          setHeadersText(text)
          setHeadersOpen(true)
        }),
      )
    }

    // Auto-analyze once files are read
    if (jsonFile) {
      Promise.all(reads).then(() => {
        const jText = jsonFile!
        const hFile = headersFile
        jText.text().then((j) => {
          if (hFile) {
            hFile.text().then((h) => analyze(j.trim(), h.trim()))
          } else {
            analyze(j.trim(), headersText.trim())
          }
        })
      })
    }
  }

  // ── Load recent event ─────────────────────────────────────────────────────

  const loadRecent = (event: RecentEvent) => {
    setJsonText(event.rawJson)
    setHeadersText(event.rawHeaders)
    if (event.rawHeaders.trim()) setHeadersOpen(true)
    setJsonError(null)
    setHeadersError(null)
    jsonTextareaRef.current?.focus()
  }

  // ── Keyboard shortcut — Enter in JSON textarea ────────────────────────────

  const handleJsonKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault()
      analyze(jsonText.trim(), headersText.trim())
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <>
    {isAnalyzing && <LoadingOverlay />}
    <div className="landing">
      {/* Header */}
      <header className="landing__header">
        <h1 className="landing__logo">JSOr</h1>
        <p className="landing__tagline">
          JSON Orchestrator — inspect, edit, and replay captured events
        </p>
      </header>

      {/* Main input card */}
      <div
        className="landing__card"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {/* JSON textarea */}
        <div>
          <div className="landing__field-label">JSON Event</div>
          <textarea
            ref={jsonTextareaRef}
            className={[
              'landing__textarea',
              jsonError ? 'landing__textarea--error' : '',
              isDragOver ? 'landing__textarea--drag-over' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            placeholder="Paste your compact JSON event here..."
            value={jsonText}
            onChange={(e: ChangeEvent<HTMLTextAreaElement>) => {
              setJsonText(e.target.value)
              if (jsonError) setJsonError(null)
            }}
            onKeyDown={handleJsonKeyDown}
            spellCheck={false}
            autoComplete="off"
          />
          {jsonError && (
            <div className="landing__error" role="alert">
              <span>⚠</span>
              <span>{jsonError}</span>
            </div>
          )}
        </div>

        {/* Headers collapsible */}
        <div className="landing__headers-section">
          <button
            type="button"
            className="landing__headers-toggle"
            onClick={() => setHeadersOpen((v) => !v)}
            aria-expanded={headersOpen}
          >
            <span
              className={[
                'landing__headers-toggle-icon',
                headersOpen ? 'landing__headers-toggle-icon--open' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              ▶
            </span>
            Kafka Headers
            <span style={{ color: 'var(--jsor-text-muted)', fontSize: 11 }}>
              (optional)
            </span>
          </button>

          {headersOpen && (
            <>
              <textarea
                className={[
                  'landing__textarea',
                  headersError ? 'landing__textarea--error' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={{ minHeight: 100 }}
                placeholder={`Paste Kafka headers here (optional)...\n[\n  {"key": "correlation-id", "value": "dGVzdA=="}\n]`}
                value={headersText}
                onChange={(e: ChangeEvent<HTMLTextAreaElement>) => {
                  setHeadersText(e.target.value)
                  if (headersError) setHeadersError(null)
                }}
                spellCheck={false}
                autoComplete="off"
              />
              {headersError && (
                <div className="landing__error" role="alert">
                  <span>⚠</span>
                  <span>{headersError}</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Drag-drop hint */}
        <p className="landing__drag-hint">
          Drop a <code>.json</code> or <code>.headers.json</code> / <code>.header.json</code> file anywhere
          in this card
        </p>

        {/* Actions */}
        <div className="landing__actions">
          <button
            type="button"
            className="landing__btn-analyze"
            onClick={handleAnalyzeClick}
            disabled={!jsonText.trim()}
          >
            Analyze Event
          </button>
        </div>
      </div>

      {/* Recent events */}
      {recentEvents.length > 0 && (
        <section className="landing__recent">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <p className="landing__recent-title">Recent Events</p>
            <button
              type="button"
              className="landing__recent-clear"
              onClick={clearRecentEvents}
            >
              Clear all
            </button>
          </div>
          <div className="landing__recent-list">
            {recentEvents.slice(0, 5).map((event) => (
              <button
                key={event.id}
                type="button"
                className="landing__recent-item"
                onClick={() => loadRecent(event)}
                title={event.rawJson}
              >
                <span className="landing__recent-preview">{event.preview}</span>
                <span className="landing__recent-time">
                  {formatRelativeTime(event.timestamp)}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
    </>
  )
}
