// ─────────────────────────────────────────────────────────────────────────────
// JSOr — Core TypeScript Types
// All interfaces and enums used across the application.
// ─────────────────────────────────────────────────────────────────────────────

// ── Field types detected by heuristic ────────────────────────────────────────

export type FieldType =
  | 'date'
  | 'identifier'
  | 'document'
  | 'account'
  | 'amount'
  | 'plain'

export type ValueType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'null'
  | 'object'
  | 'array'

// ── FieldNode — one node in the editable tree ────────────────────────────────

export interface FieldNode {
  /** Full JSON path: "$.payload.customer.id" */
  path: string
  /** Field name (last segment of path) */
  key: string
  /** Current value — may be edited */
  value: unknown
  /** Value at initial parse — never overwritten */
  originalValue: unknown
  /** Heuristic-detected type */
  type: FieldType
  /** Raw JS type of the value */
  valueType: ValueType
  /** Child nodes for objects / arrays */
  children?: FieldNode[]
  /** True if the user has edited this field */
  isModified: boolean
  /** True if the user starred this field */
  isFavorite: boolean
  /** True if this field was added to the Homologation Banner */
  isHomologation: boolean
}

// ── HeaderEntry — one decoded Kafka header ───────────────────────────────────

export interface HeaderEntry {
  key: string
  /** Original value (may be base64) */
  rawValue: string
  /** Decoded value if valid UTF-8; same as rawValue otherwise */
  displayValue: string
  isModified: boolean
  originalValue: string
}

// ── ChangeRecord — one tracked edit ──────────────────────────────────────────

export interface ChangeRecord {
  path: string
  oldValue: unknown
  newValue: unknown
  timestamp: number
  fieldType: FieldType
}

// ── ParsedEvent — result of parsing + detecting ──────────────────────────────

export interface ParsedEvent {
  /** Generated at parse time */
  id: string
  /** Unix ms timestamp of when this event was parsed */
  timestamp: number
  /** Root-level field nodes */
  fields: FieldNode[]
  /** Normalized Kafka headers */
  headers: HeaderEntry[]
  /**
   * Sorted array of all leaf JSON paths — used for profile fingerprint matching.
   * Example: ["$.amount", "$.customer.cpf", "$.customer.name", "$.id"]
   */
  fingerprint: string[]
}

// ── Profile — stored configuration for a class of JSON events ────────────────

export interface Profile {
  id: string
  name: string
  /** Sorted JSON paths used for Jaccard similarity matching */
  fingerprint: string[]
  /** Paths the user marked as homologation fields for this profile */
  homologationFields: string[]
  /** Paths the user marked as favorites for this profile */
  favorites: string[]
  createdAt: number
  updatedAt: number
}

// ── RecentEvent — lightweight entry stored in localStorage ───────────────────

export interface RecentEvent {
  id: string
  rawJson: string
  rawHeaders: string
  timestamp: number
  /** First 60 characters of rawJson — used for display */
  preview: string
}

// ── UserPreferences — miscellaneous UI preferences ───────────────────────────

export interface UserPreferences {
  defaultExpandDepth: number
  activeProfileId: string | null
}

// ── View — which screen is currently active ──────────────────────────────────

export type AppView = 'landing' | 'workspace'

// ── Right-panel active tab ────────────────────────────────────────────────────

export type RightPanelTab = 'output' | 'changes'
