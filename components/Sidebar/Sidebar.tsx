import { useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useJSOrStore } from '../../store/useJSOrStore'
import type { FieldNode } from '../../types'
import HeadersView from './HeadersView'
import ProfileManager from './ProfileManager'
import SupportFooter from './SupportFooter'
import './Sidebar.css'

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function displayValue(v: unknown): string {
  if (v === null) return 'null'
  if (typeof v === 'object') return Array.isArray(v) ? '[…]' : '{…}'
  return String(v).slice(0, 30)
}

function collectHomologation(nodes: FieldNode[]): FieldNode[] {
  const result: FieldNode[] = []
  for (const node of nodes) {
    if (node.isHomologation) result.push(node)
    if (node.children) result.push(...collectHomologation(node.children))
  }
  return result
}

function collectFavorites(nodes: FieldNode[]): FieldNode[] {
  const result: FieldNode[] = []
  for (const node of nodes) {
    if (node.isFavorite) result.push(node)
    if (node.children) result.push(...collectFavorites(node.children))
  }
  return result
}

// ─────────────────────────────────────────────────────────────────────────────
// Sidebar
// ─────────────────────────────────────────────────────────────────────────────

export default function Sidebar() {
  const {
    parsedEvent,
    activeProfileId,
    setSelectedPath,
    setActiveProfile,
    applyProfile,
    clearRecentEvents,
    recentEvents,
    hasHeaders,
  } = useJSOrStore(
    useShallow((s) => ({
      parsedEvent: s.parsedEvent,
      activeProfileId: s.activeProfileId,
      setSelectedPath: s.setSelectedPath,
      setActiveProfile: s.setActiveProfile,
      applyProfile: s.applyProfile,
      clearRecentEvents: s.clearRecentEvents,
      recentEvents: s.recentEvents,
      hasHeaders: (s.parsedEvent?.headers?.length ?? 0) > 0,
    })),
  )

  const [profileSuggestionDismissed, setProfileSuggestionDismissed] = useState(false)

  const homologationFields = parsedEvent ? collectHomologation(parsedEvent.fields) : []
  const favoriteFields = parsedEvent ? collectFavorites(parsedEvent.fields) : []

  // Resolve the suggested profile (set by LandingScreen before transition)
  // Pull from store directly to avoid adding profiles to selector above
  const profiles = useJSOrStore((s) => s.profiles)
  const suggestedProfile = activeProfileId
    ? profiles.find((p) => p.id === activeProfileId) ?? null
    : null

  // Only show suggestion when the match was made on THIS navigation (not if user already applied)
  const showSuggestion =
    suggestedProfile &&
    !profileSuggestionDismissed &&
    parsedEvent !== null

  const handleFieldClick = (path: string) => setSelectedPath(path)

  return (
    <div className="sidebar">
      <div className="sidebar__scroll">

        {/* Profile suggestion banner */}
        {showSuggestion && suggestedProfile && (
          <div className="sidebar__profile-suggestion">
            <p className="sidebar__profile-suggestion-msg">
              This looks like{' '}
              <span className="sidebar__profile-suggestion-name">
                {suggestedProfile.name}
              </span>
              . Apply this profile?
            </p>
            <div className="sidebar__profile-suggestion-actions">
              <button
                type="button"
                className="sidebar__profile-btn sidebar__profile-btn--yes"
                onClick={() => {
                  applyProfile(suggestedProfile!.id)
                  setProfileSuggestionDismissed(true)
                }}
              >
                Yes
              </button>
              <button
                type="button"
                className="sidebar__profile-btn"
                onClick={() => {
                  setActiveProfile(null)
                  setProfileSuggestionDismissed(true)
                }}
              >
                No
              </button>
            </div>
          </div>
        )}

        {/* Homologation Fields */}
        <div className="sidebar__section">
          <div className="sidebar__section-header">
            <span className="sidebar__section-title">Homologation Fields</span>
          </div>
          <div className="sidebar__section-body">
            {homologationFields.length === 0 ? (
              <p className="sidebar__empty">None pinned yet</p>
            ) : (
              homologationFields.map((node) => (
                <div
                  key={node.path}
                  className="sidebar__field-row"
                  onClick={() => handleFieldClick(node.path)}
                  title={node.path}
                >
                  <span className="sidebar__field-key">{node.key}</span>
                  <span className="sidebar__field-value">{displayValue(node.value)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Favorites */}
        <div className="sidebar__section">
          <div className="sidebar__section-header">
            <span className="sidebar__section-title">Favorites</span>
          </div>
          <div className="sidebar__section-body">
            {favoriteFields.length === 0 ? (
              <p className="sidebar__empty">None starred yet</p>
            ) : (
              favoriteFields.map((node) => (
                <div
                  key={node.path}
                  className="sidebar__field-row"
                  onClick={() => handleFieldClick(node.path)}
                  title={node.path}
                >
                  <span className="sidebar__field-key">{node.key}</span>
                  <span className="sidebar__field-value">{displayValue(node.value)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Profiles */}
        <div className="sidebar__section">
          <div className="sidebar__section-header">
            <span className="sidebar__section-title">Profiles</span>
          </div>
          <div className="sidebar__section-body" style={{ padding: 0 }}>
            <ProfileManager />
          </div>
        </div>

        {/* Headers */}
        {hasHeaders && (
          <div className="sidebar__section">
            <div className="sidebar__section-header">
              <span className="sidebar__section-title">Kafka Headers</span>
            </div>
            <div className="sidebar__section-body" style={{ padding: 0 }}>
              <HeadersView />
            </div>
          </div>
        )}

        {/* Recent Events */}
        <div className="sidebar__section">
          <div className="sidebar__section-header">
            <span className="sidebar__section-title">Recent Events</span>
            {recentEvents.length > 0 && (
              <button
                type="button"
                onClick={clearRecentEvents}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--jsor-text-muted)',
                  fontSize: 11,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  padding: 0,
                }}
              >
                Clear
              </button>
            )}
          </div>
          <div className="sidebar__section-body">
            {recentEvents.length === 0 ? (
              <p className="sidebar__empty">No recent events</p>
            ) : (
              recentEvents.slice(0, 5).map((event) => (
                <div
                  key={event.id}
                  className="sidebar__field-row"
                  title={event.rawJson}
                >
                  <span
                    className="sidebar__field-key"
                    style={{ fontFamily: 'var(--jsor-font-mono)', fontSize: 11 }}
                  >
                    {event.preview.slice(0, 28)}…
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

      </div>{/* end scroll */}

      {/* Footer — PIX + Sponsors placeholder */}
      <div className="sidebar__footer">
        <SupportFooter />
      </div>
    </div>
  )
}
