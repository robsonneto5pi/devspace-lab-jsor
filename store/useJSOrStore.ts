import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type {
  AppView,
  ChangeRecord,
  FieldNode,
  ParsedEvent,
  Profile,
  RecentEvent,
  RightPanelTab,
} from '../types'

// ─────────────────────────────────────────────────────────────────────────────
// State shape
// ─────────────────────────────────────────────────────────────────────────────

interface JSOrState {
  // ── Current event ──────────────────────────────────────────────────────────
  /** Original compact JSON — never mutated */
  rawJson: string
  /** Original headers JSON — never mutated */
  rawHeaders: string
  /** Parsed + detected event, null when on landing screen */
  parsedEvent: ParsedEvent | null

  // ── Editing state ──────────────────────────────────────────────────────────
  /** Ordered list of all user edits */
  changes: ChangeRecord[]
  /** JSON path of the currently focused field, or null */
  selectedPath: string | null

  // ── UI state ───────────────────────────────────────────────────────────────
  view: AppView
  /** Set of JSON paths that are currently expanded in the tree */
  expandedPaths: Set<string>
  activeRightTab: RightPanelTab
  /** Whether the Homologation Banner is collapsed */
  isBannerCollapsed: boolean

  // ── Profiles ───────────────────────────────────────────────────────────────
  profiles: Profile[]
  activeProfileId: string | null

  // ── Persistence ────────────────────────────────────────────────────────────
  recentEvents: RecentEvent[]
}

// ─────────────────────────────────────────────────────────────────────────────
// Actions shape
// ─────────────────────────────────────────────────────────────────────────────

interface JSOrActions {
  // ── Event lifecycle ────────────────────────────────────────────────────────
  /** Load a new event from raw strings. Triggers parse + detect externally. */
  setEvent(raw: string, headers: string, parsed: ParsedEvent): void
  /** Navigate back to the landing screen (clears current event). */
  clearEvent(): void

  // ── Field editing ─────────────────────────────────────────────────────────
  /** Update a single field value and record the change. */
  editField(path: string, newValue: unknown): void
  /** Revert a single field to its original value. */
  revertChange(path: string): void
  /** Revert all fields to their original values. */
  revertAll(): void

  // ── Header editing ────────────────────────────────────────────────────────
  /** Update a header's display value (and mark it modified). */
  editHeader(key: string, newDisplayValue: string): void
  /** Revert a single header to its original value. */
  revertHeader(key: string): void

  // ── Tree UI ────────────────────────────────────────────────────────────────
  setSelectedPath(path: string | null): void
  toggleExpanded(path: string): void
  setExpandedPaths(paths: Set<string>): void

  // ── Homologation / Favorites ───────────────────────────────────────────────
  toggleHomologation(path: string): void
  toggleFavorite(path: string): void

  // ── Right panel ────────────────────────────────────────────────────────────
  setActiveRightTab(tab: RightPanelTab): void
  toggleBanner(): void

  // ── Profiles ───────────────────────────────────────────────────────────────
  createProfile(name: string, fingerprint: string[]): Profile
  updateProfile(id: string, changes: Partial<Pick<Profile, 'name' | 'homologationFields' | 'favorites' | 'fingerprint'>>): void
  deleteProfile(id: string): void
  setActiveProfile(id: string | null): void
  /**
   * Apply a profile to the current event:
   * marks every path in profile.homologationFields as isHomologation=true,
   * marks every path in profile.favorites as isFavorite=true,
   * clears flags on all other nodes.
   */
  applyProfile(profileId: string): void
  /**
   * Snapshot the current event's homologation fields + favorites into a profile.
   */
  saveCurrentToProfile(profileId: string): void

  // ── Recent events ──────────────────────────────────────────────────────────
  addRecentEvent(event: RecentEvent): void
  clearRecentEvents(): void
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

const MAX_RECENT_EVENTS = 10

/** Recursively find a FieldNode by path and return a new root with the node updated. */
function updateFieldNode(
  nodes: FieldNode[],
  path: string,
  updater: (node: FieldNode) => FieldNode,
): FieldNode[] {
  return nodes.map((node) => {
    if (node.path === path) {
      return updater(node)
    }
    if (node.children) {
      return { ...node, children: updateFieldNode(node.children, path, updater) }
    }
    return node
  })
}

/** Find a FieldNode by path (returns undefined if not found). */
function findFieldNode(nodes: FieldNode[], path: string): FieldNode | undefined {
  for (const node of nodes) {
    if (node.path === path) return node
    if (node.children) {
      const found = findFieldNode(node.children, path)
      if (found) return found
    }
  }
  return undefined
}

// ─────────────────────────────────────────────────────────────────────────────
// Store
// ─────────────────────────────────────────────────────────────────────────────

export const useJSOrStore = create<JSOrState & JSOrActions>()(
  persist(
    (set, get) => ({
      // ── Initial state ────────────────────────────────────────────────────────
      rawJson: '',
      rawHeaders: '',
      parsedEvent: null,
      changes: [],
      selectedPath: null,
      view: 'landing',
      expandedPaths: new Set(),
      activeRightTab: 'output',
      isBannerCollapsed: false,
      profiles: [],
      activeProfileId: null,
      recentEvents: [],

      // ── Event lifecycle ──────────────────────────────────────────────────────
      setEvent(raw, headers, parsed) {
        set({
          rawJson: raw,
          rawHeaders: headers,
          parsedEvent: parsed,
          changes: [],
          selectedPath: null,
          expandedPaths: new Set(),
          view: 'workspace',
        })
      },

      clearEvent() {
        set({
          rawJson: '',
          rawHeaders: '',
          parsedEvent: null,
          changes: [],
          selectedPath: null,
          expandedPaths: new Set(),
          view: 'landing',
        })
      },

      // ── Field editing ────────────────────────────────────────────────────────
      editField(path, newValue) {
        const { parsedEvent, changes } = get()
        if (!parsedEvent) return

        const node = findFieldNode(parsedEvent.fields, path)
        if (!node) return

        const oldValue = node.value
        const fieldType = node.type

        // Update the field node in the tree
        const updatedFields = updateFieldNode(parsedEvent.fields, path, (n) => ({
          ...n,
          value: newValue,
          isModified: newValue !== n.originalValue,
        }))

        // Upsert the change record
        const existingIdx = changes.findIndex((c) => c.path === path)
        let updatedChanges: ChangeRecord[]
        const record: ChangeRecord = {
          path,
          oldValue,
          newValue,
          timestamp: Date.now(),
          fieldType,
        }

        if (existingIdx >= 0) {
          // Keep the original oldValue from the first edit
          updatedChanges = changes.map((c, i) =>
            i === existingIdx ? { ...c, newValue, timestamp: Date.now() } : c,
          )
        } else {
          updatedChanges = [...changes, record]
        }

        // Remove the change if value reverted to original
        const finalNode = findFieldNode(updatedFields, path)
        if (finalNode && !finalNode.isModified) {
          updatedChanges = updatedChanges.filter((c) => c.path !== path)
        }

        set({
          parsedEvent: { ...parsedEvent, fields: updatedFields },
          changes: updatedChanges,
        })
      },

      revertChange(path) {
        const { parsedEvent, changes } = get()
        if (!parsedEvent) return

        const node = findFieldNode(parsedEvent.fields, path)
        if (!node) return

        const updatedFields = updateFieldNode(parsedEvent.fields, path, (n) => ({
          ...n,
          value: n.originalValue,
          isModified: false,
        }))

        set({
          parsedEvent: { ...parsedEvent, fields: updatedFields },
          changes: changes.filter((c) => c.path !== path),
        })
      },

      revertAll() {
        const { parsedEvent } = get()
        if (!parsedEvent) return

        function revertNodes(nodes: FieldNode[]): FieldNode[] {
          return nodes.map((n) => ({
            ...n,
            value: n.originalValue,
            isModified: false,
            children: n.children ? revertNodes(n.children) : undefined,
          }))
        }

        set({
          parsedEvent: { ...parsedEvent, fields: revertNodes(parsedEvent.fields) },
          changes: [],
        })
      },

      // ── Header editing ───────────────────────────────────────────────────────
      editHeader(key, newDisplayValue) {
        const { parsedEvent, changes } = get()
        if (!parsedEvent) return

        const updatedHeaders = parsedEvent.headers.map((h) =>
          h.key === key
            ? { ...h, displayValue: newDisplayValue, isModified: newDisplayValue !== h.originalValue }
            : h,
        )

        const headerPath = `$headers.${key}`
        const header = parsedEvent.headers.find((h) => h.key === key)
        if (!header) return

        const existingIdx = changes.findIndex((c) => c.path === headerPath)
        let updatedChanges: ChangeRecord[]
        if (existingIdx >= 0) {
          updatedChanges = changes.map((c, i) =>
            i === existingIdx ? { ...c, newValue: newDisplayValue, timestamp: Date.now() } : c,
          )
        } else {
          updatedChanges = [
            ...changes,
            {
              path: headerPath,
              oldValue: header.displayValue,
              newValue: newDisplayValue,
              timestamp: Date.now(),
              fieldType: 'plain' as const,
            },
          ]
        }

        // Remove change record if reverted to original
        const updated = updatedHeaders.find((h) => h.key === key)
        if (updated && !updated.isModified) {
          updatedChanges = updatedChanges.filter((c) => c.path !== headerPath)
        }

        set({
          parsedEvent: { ...parsedEvent, headers: updatedHeaders },
          changes: updatedChanges,
        })
      },

      revertHeader(key) {
        const { parsedEvent, changes } = get()
        if (!parsedEvent) return

        const updatedHeaders = parsedEvent.headers.map((h) =>
          h.key === key
            ? { ...h, displayValue: h.originalValue, rawValue: h.originalValue, isModified: false }
            : h,
        )

        set({
          parsedEvent: { ...parsedEvent, headers: updatedHeaders },
          changes: changes.filter((c) => c.path !== `$headers.${key}`),
        })
      },

      // ── Tree UI ──────────────────────────────────────────────────────────────
      setSelectedPath(path) {
        set({ selectedPath: path })
      },

      toggleExpanded(path) {
        const { expandedPaths } = get()
        const next = new Set(expandedPaths)
        if (next.has(path)) {
          next.delete(path)
        } else {
          next.add(path)
        }
        set({ expandedPaths: next })
      },

      setExpandedPaths(paths) {
        set({ expandedPaths: paths })
      },

      // ── Homologation / Favorites ─────────────────────────────────────────────
      toggleHomologation(path) {
        const { parsedEvent } = get()
        if (!parsedEvent) return
        const updatedFields = updateFieldNode(parsedEvent.fields, path, (n) => ({
          ...n,
          isHomologation: !n.isHomologation,
        }))
        set({ parsedEvent: { ...parsedEvent, fields: updatedFields } })
      },

      toggleFavorite(path) {
        const { parsedEvent } = get()
        if (!parsedEvent) return
        const updatedFields = updateFieldNode(parsedEvent.fields, path, (n) => ({
          ...n,
          isFavorite: !n.isFavorite,
        }))
        set({ parsedEvent: { ...parsedEvent, fields: updatedFields } })
      },

      // ── Right panel ──────────────────────────────────────────────────────────
      setActiveRightTab(tab) {
        set({ activeRightTab: tab })
      },

      toggleBanner() {
        set((s) => ({ isBannerCollapsed: !s.isBannerCollapsed }))
      },

      // ── Profiles ─────────────────────────────────────────────────────────────
      createProfile(name, fingerprint) {
        const profile: Profile = {
          id: crypto.randomUUID(),
          name,
          fingerprint,
          homologationFields: [],
          favorites: [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        }
        set((s) => ({ profiles: [...s.profiles, profile] }))
        return profile
      },

      updateProfile(id, changes) {
        set((s) => ({
          profiles: s.profiles.map((p) =>
            p.id === id ? { ...p, ...changes, updatedAt: Date.now() } : p,
          ),
        }))
      },

      deleteProfile(id) {
        set((s) => ({
          profiles: s.profiles.filter((p) => p.id !== id),
          activeProfileId: s.activeProfileId === id ? null : s.activeProfileId,
        }))
      },

      setActiveProfile(id) {
        set({ activeProfileId: id })
      },

      applyProfile(profileId) {
        const { parsedEvent, profiles } = get()
        if (!parsedEvent) return
        const profile = profiles.find((p) => p.id === profileId)
        if (!profile) return

        const homoSet = new Set(profile.homologationFields)
        const favSet = new Set(profile.favorites)

        function applyFlags(nodes: FieldNode[]): FieldNode[] {
          return nodes.map((n) => ({
            ...n,
            isHomologation: homoSet.has(n.path),
            isFavorite: favSet.has(n.path),
            children: n.children ? applyFlags(n.children) : undefined,
          }))
        }

        set({
          parsedEvent: { ...parsedEvent, fields: applyFlags(parsedEvent.fields) },
          activeProfileId: profileId,
        })
      },

      saveCurrentToProfile(profileId) {
        const { parsedEvent, profiles } = get()
        if (!parsedEvent) return

        function collectPaths(
          nodes: FieldNode[],
          homoAcc: string[],
          favAcc: string[],
        ): void {
          for (const n of nodes) {
            if (n.isHomologation) homoAcc.push(n.path)
            if (n.isFavorite) favAcc.push(n.path)
            if (n.children) collectPaths(n.children, homoAcc, favAcc)
          }
        }

        const homologationFields: string[] = []
        const favorites: string[] = []
        collectPaths(parsedEvent.fields, homologationFields, favorites)

        set({
          profiles: profiles.map((p) =>
            p.id === profileId
              ? {
                  ...p,
                  homologationFields,
                  favorites,
                  fingerprint: parsedEvent.fingerprint,
                  updatedAt: Date.now(),
                }
              : p,
          ),
        })
      },

      // ── Recent events ─────────────────────────────────────────────────────────
      addRecentEvent(event) {
        set((s) => {
          const filtered = s.recentEvents.filter((e) => e.id !== event.id)
          return {
            recentEvents: [event, ...filtered].slice(0, MAX_RECENT_EVENTS),
          }
        })
      },

      clearRecentEvents() {
        set({ recentEvents: [] })
      },
    }),
    {
      name: 'jsor_store',
      storage: createJSONStorage(() => localStorage),
      // Persist only the data we want to survive page refresh
      partialize: (state) => ({
        profiles: state.profiles,
        activeProfileId: state.activeProfileId,
        recentEvents: state.recentEvents,
      }),
    },
  ),
)
