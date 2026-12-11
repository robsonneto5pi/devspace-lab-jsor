import type { FieldType } from '../types'

// ─────────────────────────────────────────────────────────────────────────────
// Field type detection heuristic
//
// Rules (from ARCHITECTURE.md §7):
//   1. Value heuristic runs first — overrides name heuristic
//   2. Name heuristic runs second
//   3. No match → 'plain'
// ─────────────────────────────────────────────────────────────────────────────

// ── Value patterns ────────────────────────────────────────────────────────────

const VALUE_PATTERNS: Array<{ pattern: RegExp; type: FieldType }> = [
  // ISO 8601 datetime
  { pattern: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/, type: 'date' },
  // UUID v4
  {
    pattern: /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    type: 'identifier',
  },
  // CNPJ (14 digits, must come before CPF check)
  { pattern: /^\d{14}$/, type: 'document' },
  // CPF (11 digits)
  { pattern: /^\d{11}$/, type: 'document' },
  // Numeric string with exactly 2 decimal places
  { pattern: /^\d+\.\d{2}$/, type: 'amount' },
]

// ── Name patterns ─────────────────────────────────────────────────────────────

const NAME_PATTERNS: Array<{ pattern: RegExp; type: FieldType }> = [
  // Date / time
  { pattern: /date|time|hora|data_|createdAt|updatedAt|timestamp/i, type: 'date' },
  // Document numbers
  { pattern: /cpf|cnpj|document|doc\b|documento/i, type: 'document' },
  // Account / agency
  { pattern: /conta|agencia|account|agency/i, type: 'account' },
  // Amount / value / price
  { pattern: /amount|valor|price|preco/i, type: 'amount' },
  // Identifiers — checked last so "value" doesn't accidentally match
  { pattern: /id$|Id$|ID$|_id|_key|Key$|^id$/i, type: 'identifier' },
]

// ─────────────────────────────────────────────────────────────────────────────
// detectFieldType
// ─────────────────────────────────────────────────────────────────────────────

export function detectFieldType(key: string, value: unknown): FieldType {
  // Value heuristic only applies to string values
  if (typeof value === 'string') {
    for (const { pattern, type } of VALUE_PATTERNS) {
      if (pattern.test(value)) return type
    }
  }

  // Name heuristic
  for (const { pattern, type } of NAME_PATTERNS) {
    if (pattern.test(key)) return type
  }

  return 'plain'
}
