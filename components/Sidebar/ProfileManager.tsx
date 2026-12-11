import { useState, KeyboardEvent } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useJSOrStore } from '../../store/useJSOrStore'
import './ProfileManager.css'

// ─────────────────────────────────────────────────────────────────────────────
// ProfileManager
// Renders the list of saved profiles with create / rename / delete / apply /
// save-current actions.
// ─────────────────────────────────────────────────────────────────────────────

export default function ProfileManager() {
  const {
    profiles,
    activeProfileId,
    parsedEvent,
    createProfile,
    updateProfile,
    deleteProfile,
    applyProfile,
    saveCurrentToProfile,
  } = useJSOrStore(
    useShallow((s) => ({
      profiles: s.profiles,
      activeProfileId: s.activeProfileId,
      parsedEvent: s.parsedEvent,
      createProfile: s.createProfile,
      updateProfile: s.updateProfile,
      deleteProfile: s.deleteProfile,
      applyProfile: s.applyProfile,
      saveCurrentToProfile: s.saveCurrentToProfile,
    })),
  )

  const [newName, setNewName] = useState('')
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')

  // ── Create ────────────────────────────────────────────────────────────────

  const handleCreate = () => {
    const name = newName.trim()
    if (!name) return
    const fingerprint = parsedEvent?.fingerprint ?? []
    createProfile(name, fingerprint)
    setNewName('')
  }

  const handleCreateKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleCreate()
    if (e.key === 'Escape') setNewName('')
  }

  // ── Rename ────────────────────────────────────────────────────────────────

  const startRename = (id: string, currentName: string) => {
    setRenamingId(id)
    setRenameValue(currentName)
  }

  const commitRename = (id: string) => {
    const name = renameValue.trim()
    if (name) updateProfile(id, { name })
    setRenamingId(null)
  }

  const handleRenameKeyDown = (id: string) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') commitRename(id)
    if (e.key === 'Escape') setRenamingId(null)
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="profile-mgr">
      {profiles.length === 0 && (
        <p
          style={{
            margin: 0,
            padding: '4px 16px',
            fontSize: 12,
            color: 'var(--jsor-text-muted)',
            fontStyle: 'italic',
          }}
        >
          No profiles yet
        </p>
      )}

      {profiles.map((profile) => {
        const isActive = profile.id === activeProfileId
        const isRenaming = renamingId === profile.id

        return (
          <div
            key={profile.id}
            className={`profile-mgr__row ${isActive ? 'profile-mgr__row--active' : ''}`}
          >
            {isRenaming ? (
              <input
                className="profile-mgr__rename-input"
                value={renameValue}
                autoFocus
                onChange={(e) => setRenameValue(e.target.value)}
                onBlur={() => commitRename(profile.id)}
                onKeyDown={handleRenameKeyDown(profile.id)}
              />
            ) : (
              <span
                className={`profile-mgr__name ${isActive ? 'profile-mgr__name--active' : ''}`}
                onClick={() => parsedEvent && applyProfile(profile.id)}
                title={`Apply "${profile.name}" — ${profile.fingerprint.length} paths\nCreated: ${new Date(profile.createdAt).toLocaleString()}`}
              >
                {profile.name}
              </span>
            )}

            <div className="profile-mgr__actions">
              {/* Save current event's flags into this profile */}
              {parsedEvent && (
                <button
                  type="button"
                  className="profile-mgr__save-btn"
                  onClick={() => saveCurrentToProfile(profile.id)}
                  title="Save current homologation fields + favorites to this profile"
                >
                  ↓
                </button>
              )}

              {/* Rename */}
              <button
                type="button"
                className="profile-mgr__btn"
                onClick={() => startRename(profile.id, profile.name)}
                title="Rename profile"
              >
                ✎
              </button>

              {/* Delete */}
              <button
                type="button"
                className="profile-mgr__btn profile-mgr__btn--danger"
                onClick={() => deleteProfile(profile.id)}
                title="Delete profile"
              >
                ✕
              </button>
            </div>
          </div>
        )
      })}

      {/* Create new profile */}
      <div className="profile-mgr__create">
        <input
          className="profile-mgr__create-input"
          placeholder="New profile name…"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={handleCreateKeyDown}
        />
        <button
          type="button"
          className="profile-mgr__create-btn"
          onClick={handleCreate}
          disabled={!newName.trim()}
        >
          + Add
        </button>
      </div>
    </div>
  )
}
