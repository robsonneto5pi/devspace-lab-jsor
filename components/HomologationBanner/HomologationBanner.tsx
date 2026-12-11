import { useShallow } from 'zustand/react/shallow'
import { useJSOrStore } from '../../store/useJSOrStore'
import './HomologationBanner.css'

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function displayValue(v: unknown): string {
  if (v === null) return 'null'
  if (typeof v === 'object') return Array.isArray(v) ? '[…]' : '{…}'
  return String(v)
}

// ─────────────────────────────────────────────────────────────────────────────
// HomologationBanner
// Shows all fields marked isHomologation at the top of the center panel.
// ─────────────────────────────────────────────────────────────────────────────

export default function HomologationBanner() {
  const { parsedEvent, isBannerCollapsed, toggleBanner, setSelectedPath, toggleExpanded } =
    useJSOrStore(
      useShallow((s) => ({
        parsedEvent: s.parsedEvent,
        isBannerCollapsed: s.isBannerCollapsed,
        toggleBanner: s.toggleBanner,
        setSelectedPath: s.setSelectedPath,
        toggleExpanded: s.toggleExpanded,
      })),
    )

  if (!parsedEvent) return null

  // Collect all homologation fields (recursive)
  const homologationNodes = collectHomologation(parsedEvent.fields)

  return (
    <div
      className={`hbanner ${isBannerCollapsed ? 'hbanner--collapsed' : 'hbanner--expanded'}`}
    >
      <div className="hbanner__header" onClick={toggleBanner}>
        <span className="hbanner__title">
          Homologation Fields
          {homologationNodes.length > 0 && (
            <span className="hbanner__count">{homologationNodes.length}</span>
          )}
        </span>
        <button
          type="button"
          className="hbanner__toggle"
          onClick={(e) => { e.stopPropagation(); toggleBanner() }}
          aria-label={isBannerCollapsed ? 'Expand homologation banner' : 'Collapse homologation banner'}
        >
          {isBannerCollapsed ? '▼' : '▲'}
        </button>
      </div>

      {!isBannerCollapsed && (
        <div className="hbanner__body">
          {homologationNodes.length === 0 ? (
            <p className="hbanner__empty">
              No homologation fields yet — hover a tree field and click ★ to pin it here.
            </p>
          ) : (
            homologationNodes.map((node) => (
              <div
                key={node.path}
                className={`hbanner__chip ${node.isModified ? 'hbanner__chip--modified' : ''}`}
                onClick={() => {
                  setSelectedPath(node.path)
                  // Expand all ancestor paths so the node is visible in the tree
                  const parts = node.path.split('.')
                  for (let i = 2; i <= parts.length; i++) {
                    toggleExpanded(parts.slice(0, i).join('.'))
                  }
                }}
                title={node.path}
              >
                <span className="hbanner__chip-key">{node.key}</span>
                <span className="hbanner__chip-value">{displayValue(node.value)}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Collect all nodes with isHomologation === true (recursive)
// ─────────────────────────────────────────────────────────────────────────────

import type { FieldNode } from '../../types'

function collectHomologation(nodes: FieldNode[]): FieldNode[] {
  const result: FieldNode[] = []
  for (const node of nodes) {
    if (node.isHomologation) result.push(node)
    if (node.children) result.push(...collectHomologation(node.children))
  }
  return result
}
