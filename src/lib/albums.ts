export type AlbumKind = 'album' | 'ep'

export type Album = {
  id: string
  deezerId: string | null
  title: string
  artist: string
  year: string | null
  kind: AlbumKind
  coverUrl: string | null
  genres: string[]
  nbTracks?: number | null
  duration?: number | null
  spotifyUrl: string | null
  yearSource: 'rolling-stone' | 'catalog'
  yearUncertain: boolean
}

type RawCatalog = {
  genres: string[]
  albums: {
    id: string
    deezerId?: string | null
    title: string
    artist: string
    year?: string | null
    kind?: AlbumKind
    coverUrl?: string | null
    genres?: string[]
    nbTracks?: number | null
    duration?: number | null
    spotifyUrl?: string | null
  }[]
}

type RawBest = {
  source: string
  albums: {
    rank: number
    id: string
    deezerId?: string | null
    title: string
    artist: string
    year?: string | null
    kind?: AlbumKind
    coverUrl?: string | null
    genres?: string[]
    nbTracks?: number | null
    duration?: number | null
    spotifyUrl?: string | null
  }[]
}

function normalizeText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function keyFor(title: string, artist: string): string {
  return `${normalizeText(title)}|${normalizeText(artist)}`
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Request failed: ${url}`)
  return (await response.json()) as T
}

const UNCERTAIN_TITLE_PATTERN =
  /\b(remaster|remastered|deluxe|anniversary|expanded|edition|reissue|re-?issue|remix|remixes|live|greatest|best of|collection|anthology|compilation|bonus|special|mono|stereo|demo|demos|session|sessions|single|singles|ep edition)\b/i

function validYear(year: string | null): string | null {
  if (!year) return null
  const value = Number(year)
  if (!Number.isFinite(value) || value < 1900 || value > new Date().getFullYear()) return null
  return String(year).slice(0, 4)
}

export async function loadAlbumPool(): Promise<Album[]> {
  const [catalog, best] = await Promise.all([
    fetchJson<RawCatalog>('/catalog.json'),
    fetchJson<RawBest>('/best.json'),
  ])
  if (!catalog || !Array.isArray(catalog.albums) || catalog.albums.length === 0) {
    throw new Error('Katalog tidak valid')
  }
  if (!best || !Array.isArray(best.albums)) {
    throw new Error('Data album terbaik tidak valid')
  }

  const byId = new Map<string, Album>()
  const byKey = new Map<string, Album>()
  const albums: Album[] = []

  for (const entry of catalog.albums) {
    if (!entry || typeof entry.id !== 'string' || !entry.title || !entry.artist) continue
    const album: Album = {
      id: entry.id,
      deezerId: entry.deezerId ?? null,
      title: entry.title,
      artist: entry.artist,
      year: validYear(entry.year ?? null),
      kind: entry.kind === 'ep' ? 'ep' : 'album',
      coverUrl: entry.coverUrl ?? null,
      genres: Array.isArray(entry.genres) ? [...entry.genres] : [],
      nbTracks: entry.nbTracks ?? null,
      duration: entry.duration ?? null,
      spotifyUrl: entry.spotifyUrl ?? null,
      yearSource: 'catalog',
      yearUncertain: false,
    }
    byId.set(album.id, album)
    const key = keyFor(album.title, album.artist)
    if (!byKey.has(key)) byKey.set(key, album)
    albums.push(album)
  }

  const sortedBest = [...best.albums].sort((left, right) => left.rank - right.rank)
  for (const item of sortedBest) {
    if (!item || !item.title || !item.artist) continue
    const key = keyFor(item.title, item.artist)
    let album = byId.get(item.id) ?? byKey.get(key)
    const originalYear = validYear(item.year ?? null)
    if (!album) {
      album = {
        id: item.id,
        deezerId: item.deezerId ?? null,
        title: item.title,
        artist: item.artist,
        year: originalYear,
        kind: item.kind === 'ep' ? 'ep' : 'album',
        coverUrl: item.coverUrl ?? null,
        genres: Array.isArray(item.genres) ? [...item.genres] : [],
        nbTracks: item.nbTracks ?? null,
        duration: item.duration ?? null,
        spotifyUrl: item.spotifyUrl ?? null,
        yearSource: 'rolling-stone',
        yearUncertain: false,
      }
      byId.set(album.id, album)
      byKey.set(key, album)
      albums.push(album)
    } else {
      if (originalYear) {
        album.year = originalYear
        album.yearSource = 'rolling-stone'
      }
      if (!album.spotifyUrl && item.spotifyUrl) album.spotifyUrl = item.spotifyUrl
      if (!album.coverUrl && item.coverUrl) album.coverUrl = item.coverUrl
      if (album.genres.length === 0 && Array.isArray(item.genres) && item.genres.length > 0) {
        album.genres = [...item.genres]
      }
    }
  }

  const yearsByKey = new Map<string, Set<string>>()
  for (const album of albums) {
    if (!album.year) continue
    const key = keyFor(album.title, album.artist)
    if (!yearsByKey.has(key)) yearsByKey.set(key, new Set())
    yearsByKey.get(key)?.add(album.year)
  }

  for (const album of albums) {
    if (album.yearSource === 'rolling-stone' && album.year) {
      album.yearUncertain = false
      continue
    }
    const year = validYear(album.year)
    if (!year) {
      album.year = null
      album.yearUncertain = true
      continue
    }
    album.year = year
    const titleYears = album.title.match(/\b(19\d{2}|20\d{2})\b/g) ?? []
    const titleConflicts = titleYears.some((value) => value !== year)
    const duplicateYears = (yearsByKey.get(keyFor(album.title, album.artist))?.size ?? 0) > 1
    const suspiciousTitle = UNCERTAIN_TITLE_PATTERN.test(album.title)
    album.yearUncertain = titleConflicts || duplicateYears || suspiciousTitle
  }

  albums.sort((left, right) => left.title.localeCompare(right.title) || left.id.localeCompare(right.id))
  return albums
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function hashString(value: string): number {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export function pickAlbumForDate(albums: Album[], date: Date): Album | null {
  if (albums.length === 0) return null
  return albums[hashString(dayKey(date)) % albums.length]
}

export function pickRandomAlbum(albums: Album[], excludeId?: string): Album | null {
  if (albums.length === 0) return null
  if (albums.length === 1) return albums[0]
  let pick = albums[0]
  for (let attempt = 0; attempt < 10; attempt += 1) {
    pick = albums[Math.floor(Math.random() * albums.length)]
    if (pick.id !== excludeId) return pick
  }
  const index = albums.findIndex((album) => album.id !== excludeId)
  return index >= 0 ? albums[index] : pick
}

export function displayYear(album: Album): string | null {
  if (album.yearUncertain) return null
  return album.year
}

export function genreLabel(album: Album): string {
  return album.genres.slice(0, 2).join(', ')
}

export function spotifyUrlFor(album: Album): string {
  if (album.spotifyUrl) return album.spotifyUrl
  return `https://open.spotify.com/search/${encodeURIComponent(`${album.title} ${album.artist}`)}`
}

export function formatTodayId(date: Date): string {
  try {
    return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date)
  } catch {
    return dayKey(date)
  }
}