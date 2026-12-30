import type { Recommendation, RecommendationMode } from './recommend'

const ACTIVE_KEY = 'side-two:active'

export type ActiveRecommendation = {
  recommendation: Recommendation
  mode: RecommendationMode
  seed: string
  seenIds: string[]
}

function isActive(value: unknown): value is ActiveRecommendation {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<ActiveRecommendation>
  return (
    typeof item.seed === 'string' &&
    (item.mode === 'similar' || item.mode === 'explore') &&
    Boolean(item.recommendation) &&
    typeof item.recommendation === 'object' &&
    Boolean(item.recommendation?.album) &&
    typeof item.recommendation.album.title === 'string' &&
    typeof item.recommendation.reason === 'string' &&
    (item.seenIds === undefined || (Array.isArray(item.seenIds) && item.seenIds.every((id) => typeof id === 'string')))
  )
}

export function readActive(): ActiveRecommendation | null {
  try {
    const raw = localStorage.getItem(ACTIVE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isActive(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function saveActive(active: ActiveRecommendation): void {
  try {
    localStorage.setItem(ACTIVE_KEY, JSON.stringify(active))
  } catch {
    // Penyimpanan lokal tidak tersedia; abaikan.
  }
}

export function updateActiveSeen(seenIds: string[]): void {
  const active = readActive()
  if (!active) return
  saveActive({ ...active, seenIds: [...new Set(seenIds)] })
}

export function clearActive(): void {
  try {
    localStorage.removeItem(ACTIVE_KEY)
  } catch {
    // Abaikan.
  }
}
