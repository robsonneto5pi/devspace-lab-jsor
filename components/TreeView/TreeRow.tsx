import { useState, useRef, useCallback, KeyboardEvent } from 'react'
import type { FieldNode, FieldType } from '../../types'
import { useShallow } from 'zustand/react/shallow'
import { useJSOrStore } from '../../store/useJSOrStore'
import { v4 as uuidv4 } from 'uuid'

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const INDENT_PX = 16  // pixels per indent level

const TYPE_LABELS: Record<FieldType, string> = {
  date:       'date',
  identifier: 'id',
  document:   'doc',
  account:    'acct',
  amount:     'amt',
  plain:      '',
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function valueClass(node: FieldNode): string {
  if (node.value === null) return 'tree-row__value--null'
  if (node.valueType === 'boolean') return 'tree-row__value--boolean'
  if (node.valueType === 'number') return 'tree-row__value--number'
  if (node.valueType === 'object' || node.valueType === 'array') return 'tree-row__value--object'
  return ''
}

function formatValue(node: FieldNode): string {
  if (node.value === null) return 'null'
  if (node.valueType === 'object') return '{…}'
  if (node.valueType === 'array') return '[…]'
  if (node.valueType === 'boolean') return String(node.value)
  return String(node.value)
}

function childSummary(node: FieldNode): string {
  if (!node.children) return ''
  if (node.valueType === 'object') {
    return `{ ${node.children.length} field${node.children.length !== 1 ? 's' : ''} }`
  }
  if (node.valueType === 'array') {
    return `[ ${node.children.length} item${node.children.length !== 1 ? 's' : ''} ]`
  }
  return ''
}

/**
 * For array item nodes whose key is a numeric index (0, 1, 2…),
 * try to derive a meaningful display label from well-known child fields.
 * Priority: "key" > "name" > "id" > "type" > "code" > raw numeric index.
 */
function arrayItemLabel(node: FieldNode): string | null {
  // Only applies to numeric-keyed array items that are objects
  if (!/^\d+$/.test(node.key)) return null
  if (node.valueType !== 'object' || !node.children) return null

  const LABEL_CANDIDATES = ['key', 'name', 'id', 'type', 'code', 'codigo', 'label', 'title', 'descricao']
  for (const candidate of LABEL_CANDIDATES) {
    const child = node.children.find(
      (c) => c.key.toLowerCase() === candidate && c.valueType === 'string',
    )
    if (child && child.value !== null && String(child.value).trim() !== '') {
      return String(child.value)
    }
  }
  return null
}

// ─────────────────────────────────────────────────────────────────────────────
// Props
// ─────────────────────────────────────────────────────────────────────────────

export interface TreeRowProps {
  node: FieldNode
  depth: number
  isExpanded: boolean
}

// ─────────────────────────────────────────────────────────────────────────────
// TreeRow
// ─────────────────────────────────────────────────────────────────────────────

export default function TreeRow({ node, depth, isExpanded }: TreeRowProps) {
  const [editing, setEditing] = useState(false)
  const [editValue, setEditValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const {
    selectedPath,
    changes,
    setSelectedPath,
    toggleExpanded,
    editField,
    toggleHomologation,
    toggleFavorite,
  } = useJSOrStore(
    useShallow((s) => ({
      selectedPath: s.selectedPath,
      changes: s.changes,
      setSelectedPath: s.setSelectedPath,
      toggleExpanded: s.toggleExpanded,
      editField: s.editField,
      toggleHomologation: s.toggleHomologation,
      toggleFavorite: s.toggleFavorite,
    })),
  )

  const isSelected = selectedPath === node.path
  const isModified = changes.some((c) => c.path === node.path)
  const isLeaf = !node.children
  const hasChildren = !!node.children

  // ── Handlers ────────────────────────────────────────────────────────────────

  const handleRowClick = useCallback(() => {
    setSelectedPath(node.path)
  }, [node.path, setSelectedPath])

  const handleToggle = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      toggleExpanded(node.path)
    },
    [node.path, toggleExpanded],
  )

  const startEdit = useCallback(
    (e: React.MouseEvent) => {
      if (!isLeaf) return
      e.stopPropagation()
      setEditValue(String(node.value ?? ''))
      setEditing(true)
      // Focus next tick after render
      requestAnimationFrame(() => inputRef.current?.select())
    },
    [isLeaf, node.value],
  )

  const commitEdit = useCallback(() => {
    setEditing(false)
    // Coerce to original type
    let newValue: unknown = editValue
    if (node.valueType === 'number') {
      const n = Number(editValue)
      newValue = isNaN(n) ? editValue : n
    } else if (node.valueType === 'boolean') {
      newValue = editValue === 'true'
    } else if (node.valueType === 'null' && editValue === 'null') {
      newValue = null
    }
    if (newValue !== node.value) {
      editField(node.path, newValue)
    }
  }, [editValue, editField, node.path, node.value, node.valueType])

  const handleInputKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') { e.preventDefault(); commitEdit() }
      if (e.key === 'Escape') { e.preventDefault(); setEditing(false) }
    },
    [commitEdit],
  )

  const handleNow = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      editField(node.path, new Date().toISOString())
    },
    [editField, node.path],
  )

  const handleGuid = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      editField(node.path, uuidv4())
    },
    [editField, node.path],
  )

  const handleCopy = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      navigator.clipboard.writeText(String(node.value ?? ''))
    },
    [node.value],
  )

  const handleToggleFavorite = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      toggleFavorite(node.path)
    },
    [node.path, toggleFavorite],
  )

  const handleToggleHomologation = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      toggleHomologation(node.path)
    },
    [node.path, toggleHomologation],
  )

  // ── Render ───────────────────────────────────────────────────────────────────

  const rowClasses = [
    'tree-row',
    isSelected ? 'tree-row--selected' : '',
    isModified ? 'tree-row--modified' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const badgeLabel = TYPE_LABELS[node.type]
  const showBadge = badgeLabel && node.type !== 'plain'
  const badgeAlways = node.isHomologation || node.isFavorite
  const smartLabel = arrayItemLabel(node)

  return (
    <div
      className={rowClasses}
      onClick={handleRowClick}
      style={{ paddingLeft: depth * INDENT_PX + 4 }}
      data-path={node.path}
    >
      {/* Expand toggle or spacer */}
      {hasChildren ? (
        <button
          type="button"
          className={`tree-row__toggle ${isExpanded ? 'tree-row__toggle--expanded' : ''}`}
          onClick={handleToggle}
          aria-label={isExpanded ? 'Collapse' : 'Expand'}
          tabIndex={-1}
        >
          ▶
        </button>
      ) : (
        <span className="tree-row__spacer" />
      )}

      {/* Key — show smart label for numeric array items, raw key otherwise */}
      {smartLabel ? (
        <span className="tree-row__key tree-row__key--object">
          <span className="tree-row__key-label">{smartLabel}</span>
          <span className="tree-row__key-index">{node.key}</span>
        </span>
      ) : (
        <span
          className={`tree-row__key ${hasChildren ? 'tree-row__key--object' : ''}`}
        >
          {node.key}
        </span>
      )}
      <span className="tree-row__colon">:</span>

      {/* Value / inline edit / child summary */}
      {hasChildren ? (
        <span className="tree-row__summary">{childSummary(node)}</span>
      ) : editing ? (
        <input
          ref={inputRef}
          className="tree-row__input"
          value={editValue}
          autoFocus
          onChange={(e) => setEditValue(e.target.value)}
          onKeyDown={handleInputKeyDown}
          onBlur={commitEdit}
          onClick={(e) => e.stopPropagation()}
        />
      ) : (
        <span
          className={`tree-row__value ${valueClass(node)}`}
          onDoubleClick={isLeaf ? startEdit : undefined}
          onClick={isLeaf ? startEdit : undefined}
          title={isLeaf ? String(node.value ?? 'null') : undefined}
        >
          {formatValue(node)}
        </span>
      )}

      {/* Always-visible action buttons for date and identifier leaf fields */}
      {isLeaf && !editing && (
        <div className="tree-row__actions">
          {node.type === 'date' && (
            <button
              type="button"
              className="tree-row__action-btn"
              onClick={handleNow}
              title="Set to current timestamp"
            >
              ⏱ Now
            </button>
          )}
          {node.type === 'identifier' && (
            <button
              type="button"
              className="tree-row__action-btn"
              onClick={handleGuid}
              title="Generate new UUID v4"
            >
              ⟳ GUID
            </button>
          )}
        </div>
      )}

      {/* Type badge — visible on hover / always for homologation+favorites */}
      {showBadge && (
        <span
          className={[
            'tree-row__badge',
            `tree-row__badge--${node.type}`,
            badgeAlways ? 'tree-row__badge--always' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {badgeLabel}
        </span>
      )}

      {/* Hover-only actions */}
      <div className="tree-row__hover-actions">
        {isLeaf && (
          <button
            type="button"
            className="tree-row__hover-btn"
            onClick={handleCopy}
            title="Copy value"
          >
            ⎘
          </button>
        )}
        <button
          type="button"
          className={`tree-row__hover-btn ${node.isFavorite ? 'tree-row__hover-btn--active' : ''}`}
          onClick={handleToggleFavorite}
          title={node.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
        >
          {node.isFavorite ? '★' : '☆'}
        </button>
        <button
          type="button"
          className={`tree-row__hover-btn ${node.isHomologation ? 'tree-row__hover-btn--active' : ''}`}
          onClick={handleToggleHomologation}
          title={node.isHomologation ? 'Remove from homologation' : 'Add to homologation banner'}
        >
          {node.isHomologation ? '📌' : '📍'}
        </button>
      </div>
    </div>
  )
}
