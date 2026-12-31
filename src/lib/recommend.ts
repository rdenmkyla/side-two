import { loadBest } from './best'
import { dateKey, loadCatalog, type CatalogData, type CatalogEntry } from './catalog'
import type { BestData } from './best'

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

export type LibraryAlbum = CatalogEntry & {
  bestRank?: number
}

export type LibraryData = {
  albums: LibraryAlbum[]
  byId: Map<string, LibraryAlbum>
  genres: string[]
  bestSource: string
  bestAlbums: LibraryAlbum[]
  topArtists: { name: string; count: number; genres: string[] }[]
  allArtists: string[]
}

export type ScoredAlbum = {
  album: LibraryAlbum
  score: number
}

export const PROFILE_KEY = 'side-two:profile'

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

function stringArray(value: unknown): string[] {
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
      genres: stringArray(parsed.genres),
      artists: stringArray(parsed.artists),
      liked: stringArray(parsed.liked),
      queue: stringArray(parsed.queue),
      collection: stringArray(parsed.collection),
      disliked: stringArray(parsed.disliked),
      skipped: stringArray(parsed.skipped),
    }
  } catch {
    return emptyProfile()
  }
}

export function writeProfile(profile: Profile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
  } catch {
    // ignore storage errors
  }
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function dedupeKey(title: string, artist: string): string {
  return `${normalizeText(title)}|${normalizeText(artist)}`
}

function hashString(value: string): number {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export function buildLibrary(catalog: CatalogData, best: BestData): LibraryData {
  const byId = new Map<string, LibraryAlbum>()
  const byKey = new Map<string, LibraryAlbum>()
  const albums: LibraryAlbum[] = []

  for (const entry of catalog.albums) {
    const copy: LibraryAlbum = { ...entry, genres: [...entry.genres] }
    byId.set(copy.id, copy)
    byKey.set(dedupeKey(copy.title, copy.artist), copy)
    albums.push(copy)
  }

  const bestAlbums: LibraryAlbum[] = []
  for (const item of [...best.albums].sort((left, right) => left.rank - right.rank)) {
    const key = dedupeKey(item.title, item.artist)
    let album = byId.get(item.id) ?? byKey.get(key)
    if (!album) {
      album = {
        id: item.id,
        deezerId: item.deezerId ?? '',
        title: item.title,
        artist: item.artist,
        year: item.year,
        kind: item.kind,
        coverUrl: item.coverUrl,
        genres: [...item.genres],
        nbTracks: item.nbTracks ?? null,
        duration: item.duration ?? null,
        spotifyUrl: item.spotifyUrl ?? null,
      }
      byId.set(album.id, album)
      byKey.set(key, album)
      albums.push(album)
    } else {
      if (!album.spotifyUrl && item.spotifyUrl) album.spotifyUrl = item.spotifyUrl
      if (!album.coverUrl && item.coverUrl) album.coverUrl = item.coverUrl
      if (album.genres.length === 0 && item.genres.length > 0) album.genres = [...item.genres]
    }
    album.bestRank = item.rank
    bestAlbums.push(album)
  }

  const genreSet = new Set<string>(catalog.genres)
  for (const album of albums) for (const genre of album.genres) genreSet.add(genre)
  const genres = [...genreSet].sort((left, right) => left.localeCompare(right))

  const artistMap = new Map<string, { name: string; count: number; genres: Set<string> }>()
  for (const album of albums) {
    const name = album.artist.trim()
    if (!name) continue
    const key = normalizeText(name)
    const current = artistMap.get(key) ?? { name, count: 0, genres: new Set<string>() }
    current.count += 1
    for (const genre of album.genres) current.genres.add(genre)
    artistMap.set(key, current)
  }
  const topArtists = [...artistMap.values()]
    .map((item) => ({ name: item.name, count: item.count, genres: [...item.genres] }))
    .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name))
  const allArtists = [...artistMap.values()].map((item) => item.name).sort((left, right) => left.localeCompare(right))

  return {
    albums,
    byId,
    genres,
    bestSource: best.source,
    bestAlbums,
    topArtists,
    allArtists,
  }
}

export async function loadLibrary(): Promise<LibraryData> {
  const [catalog, best] = await Promise.all([loadCatalog(), loadBest()])
  if (catalog.albums.length === 0) throw new Error('empty-catalog')
  return buildLibrary(catalog, best)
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

export type Taste = {
  genreWeights: Map<string, number>
  artistWeights: Map<string, number>
}

export function buildTaste(profile: Profile, byId: Map<string, LibraryAlbum>): Taste {
  const genreWeights = new Map<string, number>()
  const artistWeights = new Map<string, number>()
  const add = (map: Map<string, number>, key: string, value: number) => {
    if (!key) return
    map.set(key, (map.get(key) ?? 0) + value)
  }

  for (const genre of profile.genres) add(genreWeights, genre, 3)
  for (const artist of profile.artists) add(artistWeights, normalizeText(artist), 4)
  for (const [ids, genreWeight, artistWeight] of [
    [profile.liked, 2, 3],
    [profile.collection, 1, 1.5],
    [profile.queue, 0.8, 1],
  ] as [string[], number, number][]) {
    for (const id of ids) {
      const album = byId.get(id)
      if (!album) continue
      for (const genre of album.genres) add(genreWeights, genre, genreWeight)
      add(artistWeights, normalizeText(album.artist), artistWeight)
    }
  }
  for (const id of profile.disliked) {
    const album = byId.get(id)
    if (!album) continue
    for (const genre of album.genres) add(genreWeights, genre, -1)
    add(artistWeights, normalizeText(album.artist), -1.5)
  }
  return { genreWeights, artistWeights }
}

function tasteScore(album: LibraryAlbum, taste: Taste): number {
  let score = 0
  const artistWeight = taste.artistWeights.get(normalizeText(album.artist)) ?? 0
  if (artistWeight > 0) score += artistWeight * 2
  if (artistWeight < 0) score += artistWeight * 0.8
  for (const genre of album.genres) {
    const weight = taste.genreWeights.get(genre) ?? 0
    if (weight > 0) score += weight * 1.2
    else if (weight < 0) score += weight * 0.6
  }
  return score
}

function bestBoost(rank: number): number {
  if (rank <= 10) return 5.5
  if (rank <= 100) return 5.0
  if (rank <= 300) return 4.2
  return 3.6
}

export function recommendAlbums(library: LibraryData, profile: Profile, date: Date, limit = 10): ScoredAlbum[] {
  const todayKey = dateKey(date)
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
    let score = tasteScore(album, taste)
    if (album.bestRank) score += bestBoost(album.bestRank)
    score += ((hashString(`${album.id}|${todayKey}`) % 10000) / 10000) * 0.9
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

export function bestMatches(
  library: LibraryData,
  profile: Profile,
  date: Date,
  genre: string | null = null,
): ScoredAlbum[] {
  const todayKey = dateKey(date)
  const taste = buildTaste(profile, library.byId)
  const withTaste = hasTaste(profile)
  const pool = genre ? library.bestAlbums.filter((album) => album.genres.includes(genre)) : library.bestAlbums
  const scored = pool.map((album) => {
    let score = tasteScore(album, taste)
    if (withTaste) score += ((hashString(`${album.id}|${todayKey}`) % 10000) / 10000) * 0.4
    return { album, score }
  })
  if (!withTaste) {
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