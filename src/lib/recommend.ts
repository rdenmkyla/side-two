import { normalizeText, type LibraryAlbum, type LibraryData } from './library'

export type Profile = {
  onboarded: boolean
  genres: string[]
  artists: string[]
  liked: string[]
  queue: string[]
  collection: string[]
  disliked: string[]
  skipped: string[]
}

export type ScoredAlbum = {
  album: LibraryAlbum
  score: number
}

const PROFILE_KEY = 'side-two:profile'

export function emptyProfile(): Profile {
  return {
    onboarded: false,
    genres: [],
    artists: [],
    liked: [],
    queue: [],
    collection: [],
    disliked: [],
    skipped: [],
  }
}

function cleanList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return [...new Set(value.filter((item): item is string => typeof item === 'string' && item.length > 0))]
}

export function readProfile(): Profile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY)
    if (!raw) return emptyProfile()
    const parsed = JSON.parse(raw) as Partial<Profile> | null
    if (!parsed || typeof parsed !== 'object') return emptyProfile()
    return {
      onboarded: Boolean(parsed.onboarded),
      genres: cleanList(parsed.genres),
      artists: cleanList(parsed.artists),
      liked: cleanList(parsed.liked),
      queue: cleanList(parsed.queue),
      collection: cleanList(parsed.collection),
      disliked: cleanList(parsed.disliked),
      skipped: cleanList(parsed.skipped),
    }
  } catch {
    return emptyProfile()
  }
}

export function saveProfile(profile: Profile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
  } catch {
    // Storage is optional; state still works for the session.
  }
}

export function hasTaste(profile: Profile): boolean {
  return (
    profile.genres.length > 0 ||
    profile.artists.length > 0 ||
    profile.liked.length > 0 ||
    profile.queue.length > 0 ||
    profile.collection.length > 0
  )
}

type Taste = {
  genres: Map<string, number>
  artists: Map<string, number>
}

function buildTaste(profile: Profile, byId: Map<string, LibraryAlbum>): Taste {
  const genres = new Map<string, number>()
  const artists = new Map<string, number>()
  const add = (map: Map<string, number>, key: string, value: number) => {
    if (!key) return
    map.set(key, (map.get(key) ?? 0) + value)
  }

  for (const genre of profile.genres) add(genres, genre, 3)
  for (const artist of profile.artists) add(artists, normalizeText(artist), 4)
  const signals: [string[], number, number][] = [
    [profile.liked, 2, 3],
    [profile.collection, 1, 1.5],
    [profile.queue, 0.8, 1],
  ]
  for (const [ids, genreWeight, artistWeight] of signals) {
    for (const id of ids) {
      const album = byId.get(id)
      if (!album) continue
      for (const genre of album.genres) add(genres, genre, genreWeight)
      add(artists, normalizeText(album.artist), artistWeight)
    }
  }
  for (const id of profile.disliked) {
    const album = byId.get(id)
    if (!album) continue
    for (const genre of album.genres) add(genres, genre, -1)
    add(artists, normalizeText(album.artist), -1.5)
  }
  return { genres, artists }
}

function scoreForTaste(album: LibraryAlbum, taste: Taste): number {
  let score = 0
  const artist = taste.artists.get(normalizeText(album.artist)) ?? 0
  if (artist > 0) score += artist * 2
  if (artist < 0) score += artist * 0.8
  for (const genre of album.genres) {
    const weight = taste.genres.get(genre) ?? 0
    if (weight > 0) score += weight * 1.2
    else if (weight < 0) score += weight * 0.6
  }
  return score
}

function hash(value: string): number {
  let result = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index)
    result = Math.imul(result, 16777619)
  }
  return result >>> 0
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function bestBoost(rank: number): number {
  if (rank <= 10) return 5.5
  if (rank <= 100) return 5
  if (rank <= 300) return 4.2
  return 3.6
}

export function recommendAlbums(library: LibraryData, profile: Profile, date: Date, limit = 12): ScoredAlbum[] {
  const key = dayKey(date)
  const taste = buildTaste(profile, library.byId)
  const excluded = new Set([
    ...profile.liked,
    ...profile.queue,
    ...profile.collection,
    ...profile.disliked,
    ...profile.skipped,
  ])
  const scored: ScoredAlbum[] = []
  for (const album of library.albums) {
    if (excluded.has(album.id)) continue
    let score = scoreForTaste(album, taste)
    if (album.bestRank) score += bestBoost(album.bestRank)
    score += ((hash(`${album.id}|${key}`) % 10000) / 10000) * 0.9
    scored.push({ album, score })
  }
  scored.sort(
    (left, right) =>
      right.score - left.score ||
      (left.album.bestRank ?? 9999) - (right.album.bestRank ?? 9999) ||
      left.album.title.localeCompare(right.album.title),
  )
  return scored.slice(0, limit)
}

export function rankBestAlbums(
  library: LibraryData,
  profile: Profile,
  date: Date,
  genre: string | null,
): ScoredAlbum[] {
  const key = dayKey(date)
  const taste = buildTaste(profile, library.byId)
  const personalize = hasTaste(profile)
  const pool = genre ? library.bestAlbums.filter((album) => album.genres.includes(genre)) : library.bestAlbums
  const scored = pool.map((album) => {
    let score = scoreForTaste(album, taste)
    if (personalize) score += ((hash(`${album.id}|${key}`) % 10000) / 10000) * 0.4
    return { album, score }
  })
  if (!personalize) {
    return scored
      .slice()
      .sort((left, right) => (left.album.bestRank ?? 9999) - (right.album.bestRank ?? 9999))
  }
  scored.sort(
    (left, right) =>
      right.score - left.score ||
      (left.album.bestRank ?? 9999) - (right.album.bestRank ?? 9999),
  )
  return scored
}