import type { Profile } from '../types'

// ─────────────────────────────────────────────────────────────────────────────
// Profile fingerprint matching
//
// A fingerprint is a sorted array of all leaf JSON paths.
// Similarity is measured with the Jaccard index:
//   |intersection| / |union|
// Profiles with similarity >= PROFILE_MATCH_THRESHOLD are candidates.
// ─────────────────────────────────────────────────────────────────────────────

const PROFILE_MATCH_THRESHOLD = 0.8

// ─────────────────────────────────────────────────────────────────────────────
// jaccardSimilarity
// ─────────────────────────────────────────────────────────────────────────────

export function jaccardSimilarity(a: string[], b: string[]): number {
  if (a.length === 0 && b.length === 0) return 1
  if (a.length === 0 || b.length === 0) return 0

  const setA = new Set(a)
  const setB = new Set(b)

  let intersectionSize = 0
  for (const item of setA) {
    if (setB.has(item)) intersectionSize++
  }

  const unionSize = setA.size + setB.size - intersectionSize
  return intersectionSize / unionSize
}

// ─────────────────────────────────────────────────────────────────────────────
// findMatchingProfile
// Returns the best-matching profile if similarity >= threshold, else null.
// If multiple profiles tie, the most recently updated one wins.
// ─────────────────────────────────────────────────────────────────────────────

export function findMatchingProfile(
  fingerprint: string[],
  profiles: Profile[],
): Profile | null {
  let best: Profile | null = null
  let bestScore = PROFILE_MATCH_THRESHOLD - Number.EPSILON  // must exceed threshold

  for (const profile of profiles) {
    const score = jaccardSimilarity(fingerprint, profile.fingerprint)
    if (score > bestScore || (score === bestScore && best && profile.updatedAt > best.updatedAt)) {
      best = profile
      bestScore = score
    }
  }

  return best
}
