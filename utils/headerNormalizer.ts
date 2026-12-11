import type { HeaderEntry } from '../types'

// ─────────────────────────────────────────────────────────────────────────────
// Header normalizer
//
// Input format (raw Kafka headers):
//   [{"key": "correlation-id", "value": "dGVzdA=="},  ...]
//
// Normalized display:
//   correlation-id = test        (decoded if valid UTF-8 base64)
// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// parseHeaders
// Accepts raw JSON string → HeaderEntry[].
// Returns empty array + error message on failure.
// ─────────────────────────────────────────────────────────────────────────────

export interface HeadersParseResult {
  ok: boolean
  headers: HeaderEntry[]
  error?: string
}

export function parseHeaders(raw: string): HeadersParseResult {
  const trimmed = raw.trim()
  if (!trimmed) {
    return { ok: true, headers: [] }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    return { ok: false, headers: [], error: 'Headers must be valid JSON.' }
  }

  // Accept both a raw array [...] and a wrapper object { "headers": [...] }
  if (
    typeof parsed === 'object' &&
    parsed !== null &&
    !Array.isArray(parsed) &&
    'headers' in parsed &&
    Array.isArray((parsed as Record<string, unknown>).headers)
  ) {
    parsed = (parsed as Record<string, unknown>).headers
  }

  if (!Array.isArray(parsed)) {
    return {
      ok: false,
      headers: [],
      error: 'Headers must be a JSON array (e.g. [{"key": "...", "value": "..."}]).',
    }
  }

  return { ok: true, headers: normalizeHeaders(parsed) }
}

// ─────────────────────────────────────────────────────────────────────────────
// normalizeHeaders
// Converts a raw unknown[] (already parsed) → HeaderEntry[].
// Silently skips malformed entries.
// ─────────────────────────────────────────────────────────────────────────────

export function normalizeHeaders(headers: unknown[]): HeaderEntry[] {
  const result: HeaderEntry[] = []

  for (const item of headers) {
    if (!isRawHeader(item)) continue

    const rawValue = String(item.value)
    const displayValue = tryDecodeBase64(rawValue)

    result.push({
      key: String(item.key),
      rawValue,
      displayValue,
      isModified: false,
      originalValue: rawValue,
    })
  }

  return result
}

// ─────────────────────────────────────────────────────────────────────────────
// headersToOutput
// Converts HeaderEntry[] back to the original array structure for export.
// Uses rawValue for unmodified headers; re-encodes modified values to base64
// only if the original was base64 — otherwise uses the new value as-is.
// ─────────────────────────────────────────────────────────────────────────────

export function headersToOutput(headers: HeaderEntry[]): unknown[] {
  return headers.map((h) => {
    let outputValue = h.rawValue

    if (h.isModified) {
      // If the original was base64, encode the new display value back
      const originalDecoded = tryDecodeBase64(h.originalValue)
      const wasBase64 = originalDecoded !== h.originalValue
      outputValue = wasBase64 ? btoa(h.displayValue) : h.displayValue
    }

    return { key: h.key, value: outputValue }
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

interface RawHeader {
  key: unknown
  value: unknown
}

function isRawHeader(item: unknown): item is RawHeader {
  return (
    typeof item === 'object' &&
    item !== null &&
    'key' in item &&
    'value' in item
  )
}

/**
 * Attempts to decode a base64 string to UTF-8.
 * Returns the decoded string if successful, or the original string otherwise.
 */
function tryDecodeBase64(value: string): string {
  // Quick heuristic: base64 strings are only [A-Za-z0-9+/=]
  if (!/^[A-Za-z0-9+/]+=*$/.test(value)) return value

  try {
    const decoded = atob(value)
    // Verify it's valid UTF-8 by re-encoding and checking
    const bytes = new Uint8Array(decoded.length)
    for (let i = 0; i < decoded.length; i++) {
      bytes[i] = decoded.charCodeAt(i)
    }
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    // Only prefer the decoded version if it differs and looks like text
    return text !== value ? text : value
  } catch {
    return value
  }
}
