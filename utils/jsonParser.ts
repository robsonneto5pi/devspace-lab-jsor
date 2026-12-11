import { detectFieldType } from './fieldDetector'
import type { FieldNode, FieldType, ParsedEvent, ValueType } from '../types'
import { v4 as uuidv4 } from 'uuid'

// ─────────────────────────────────────────────────────────────────────────────
// Public result types
// ─────────────────────────────────────────────────────────────────────────────

export interface ParseSuccess {
  ok: true
  event: ParsedEvent
}

export interface ParseFailure {
  ok: false
  error: string
}

export type ParseResult = ParseSuccess | ParseFailure

// ─────────────────────────────────────────────────────────────────────────────
// parseJson
// Validates raw string, builds the full ParsedEvent (no headers — that's
// handled separately by headerNormalizer).
// ─────────────────────────────────────────────────────────────────────────────

export function parseJson(raw: string): ParseResult {
  const trimmed = raw.trim()
  if (!trimmed) {
    return { ok: false, error: 'Input is empty.' }
  }

  let obj: unknown
  try {
    obj = JSON.parse(trimmed)
  } catch (e) {
    const msg = e instanceof SyntaxError ? e.message : 'Invalid JSON'
    return { ok: false, error: `JSON parse error: ${msg}` }
  }

  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
    return {
      ok: false,
      error: 'Input must be a JSON object (not an array or primitive).',
    }
  }

  const fields = buildFieldTree(obj as Record<string, unknown>, '$')
  const fingerprint = computeFingerprint(obj)

  const event: ParsedEvent = {
    id: uuidv4(),
    timestamp: Date.now(),
    fields,
    headers: [],        // populated later by headerNormalizer
    fingerprint,
  }

  return { ok: true, event }
}

// ─────────────────────────────────────────────────────────────────────────────
// buildFieldTree
// Recursively converts a plain JS object into FieldNode[].
// parentPath: the JSON path of the parent, e.g. "$" or "$.payload"
// ─────────────────────────────────────────────────────────────────────────────

export function buildFieldTree(
  obj: Record<string, unknown>,
  parentPath: string,
): FieldNode[] {
  return Object.entries(obj).map(([key, value]) => {
    const path = `${parentPath}.${key}`
    return buildNode(key, value, path)
  })
}

function buildNode(key: string, value: unknown, path: string): FieldNode {
  const valueType = getValueType(value)

  if (valueType === 'object') {
    const children = buildFieldTree(value as Record<string, unknown>, path)
    return makeNode(key, value, path, valueType, 'plain', children)
  }

  if (valueType === 'array') {
    const arr = value as unknown[]
    const children = arr.map((item, idx) => {
      const childPath = `${path}[${idx}]`
      const childValueType = getValueType(item)
      if (childValueType === 'object') {
        const grandChildren = buildFieldTree(
          item as Record<string, unknown>,
          childPath,
        )
        return makeNode(String(idx), item, childPath, childValueType, 'plain', grandChildren)
      }
      if (childValueType === 'array') {
        // Nested arrays — treat each sub-item recursively
        const grandChildren = (item as unknown[]).map((sub, subIdx) =>
          buildNode(String(subIdx), sub, `${childPath}[${subIdx}]`),
        )
        return makeNode(String(idx), item, childPath, childValueType, 'plain', grandChildren)
      }
      const type = detectFieldType(String(idx), item)
      return makeNode(String(idx), item, childPath, childValueType, type)
    })
    return makeNode(key, value, path, valueType, 'plain', children)
  }

  // Leaf node — run heuristic detection
  const type = detectFieldType(key, value)
  return makeNode(key, value, path, valueType, type)
}

function makeNode(
  key: string,
  value: unknown,
  path: string,
  valueType: ValueType,
  type: FieldType,
  children?: FieldNode[],
): FieldNode {
  return {
    path,
    key,
    value,
    originalValue: value,
    type,
    valueType,
    children,
    isModified: false,
    isFavorite: false,
    isHomologation: false,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// computeFingerprint
// Returns a sorted array of all leaf JSON paths.
// Used for Jaccard similarity matching with stored profiles.
// ─────────────────────────────────────────────────────────────────────────────

export function computeFingerprint(obj: unknown, parentPath = '$'): string[] {
  if (typeof obj !== 'object' || obj === null) {
    return [parentPath]
  }

  if (Array.isArray(obj)) {
    if (obj.length === 0) return [parentPath]
    // Use only the first element as representative (avoids path explosion)
    return computeFingerprint(obj[0], `${parentPath}[]`)
  }

  const paths: string[] = []
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    const childPath = `${parentPath}.${key}`
    paths.push(...computeFingerprint(value, childPath))
  }
  return paths.sort()
}

// ─────────────────────────────────────────────────────────────────────────────
// buildOutputJson
// Reconstructs a compact JSON string from the FieldNode tree.
// Edited values are used; object/array structure is preserved.
// ─────────────────────────────────────────────────────────────────────────────

export function buildOutputJson(fields: FieldNode[]): string {
  return JSON.stringify(nodesToObject(fields))
}

export function buildFormattedJson(fields: FieldNode[]): string {
  return JSON.stringify(nodesToObject(fields), null, 2)
}

function nodesToObject(fields: FieldNode[]): unknown {
  const result: Record<string, unknown> = {}
  for (const node of fields) {
    result[node.key] = nodeToValue(node)
  }
  return result
}

function nodeToValue(node: FieldNode): unknown {
  if (node.valueType === 'object' && node.children) {
    return nodesToObject(node.children)
  }
  if (node.valueType === 'array' && node.children) {
    return node.children.map(nodeToValue)
  }
  return node.value
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function getValueType(value: unknown): ValueType {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  switch (typeof value) {
    case 'string':  return 'string'
    case 'number':  return 'number'
    case 'boolean': return 'boolean'
    case 'object':  return 'object'
    default:        return 'string'
  }
}
