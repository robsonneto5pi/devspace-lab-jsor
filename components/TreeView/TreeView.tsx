import { useRef, useMemo, useEffect } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useShallow } from 'zustand/react/shallow'
import { useJSOrStore } from '../../store/useJSOrStore'
import type { FieldNode } from '../../types'
import TreeRow from './TreeRow'
import './TreeView.css'

// ─────────────────────────────────────────────────────────────────────────────
// Flattened row — what the virtualizer consumes
// ─────────────────────────────────────────────────────────────────────────────

interface FlatRow {
  node: FieldNode
  depth: number
  isExpanded: boolean
}

// ─────────────────────────────────────────────────────────────────────────────
// flattenTree
// Converts the recursive FieldNode tree into a flat ordered array.
// Only includes nodes whose ancestors are all expanded.
// ─────────────────────────────────────────────────────────────────────────────

function flattenTree(
  nodes: FieldNode[],
  expandedPaths: Set<string>,
  depth = 0,
): FlatRow[] {
  const rows: FlatRow[] = []
  for (const node of nodes) {
    const isExpanded = expandedPaths.has(node.path)
    rows.push({ node, depth, isExpanded })
    if (node.children && isExpanded) {
      rows.push(...flattenTree(node.children, expandedPaths, depth + 1))
    }
  }
  return rows
}

// ─────────────────────────────────────────────────────────────────────────────
// TreeView
// ─────────────────────────────────────────────────────────────────────────────

const ROW_HEIGHT = 32  // must match .tree-row height in CSS

export default function TreeView() {
  const { parsedEvent, expandedPaths, selectedPath, setExpandedPaths } = useJSOrStore(
    useShallow((s) => ({
      parsedEvent: s.parsedEvent,
      expandedPaths: s.expandedPaths,
      selectedPath: s.selectedPath,
      setExpandedPaths: s.setExpandedPaths,
    })),
  )

  const scrollContainerRef = useRef<HTMLDivElement>(null)

  // ── Auto-expand first level on initial load ────────────────────────────────
  useEffect(() => {
    if (!parsedEvent || expandedPaths.size > 0) return
    const firstLevel = new Set<string>()
    for (const node of parsedEvent.fields) {
      if (node.children) firstLevel.add(node.path)
    }
    if (firstLevel.size > 0) setExpandedPaths(firstLevel)
  }, [parsedEvent]) // intentionally omit expandedPaths to run only on first load

  // ── Flatten the visible tree ───────────────────────────────────────────────
  const flatRows = useMemo(() => {
    if (!parsedEvent) return []
    return flattenTree(parsedEvent.fields, expandedPaths)
  }, [parsedEvent, expandedPaths])

  // ── TanStack Virtual ───────────────────────────────────────────────────────
  const virtualizer = useVirtualizer({
    count: flatRows.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 20,
  })

  const virtualItems = virtualizer.getVirtualItems()

  // ── Scroll selected row into view ──────────────────────────────────────────
  useEffect(() => {
    if (!selectedPath) return
    const idx = flatRows.findIndex((r) => r.node.path === selectedPath)
    if (idx >= 0) virtualizer.scrollToIndex(idx, { align: 'auto' })
  }, [selectedPath]) // intentionally omit flatRows/virtualizer refs

  // ── Empty state ────────────────────────────────────────────────────────────
  if (!parsedEvent || flatRows.length === 0) {
    return (
      <div className="tree">
        <div className="tree__empty">No fields to display</div>
      </div>
    )
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="tree" ref={scrollContainerRef}>
      {/* Total height container — virtualizer needs this to set scrollbar size */}
      <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
        {/* Only render visible rows */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            transform: `translateY(${virtualItems[0]?.start ?? 0}px)`,
          }}
        >
          {virtualItems.map((vItem) => {
            const row = flatRows[vItem.index]!
            return (
              <TreeRow
                key={row.node.path}
                node={row.node}
                depth={row.depth}
                isExpanded={row.isExpanded}
              />
            )
          })}
        </div>
      </div>
    </div>
  )
}
