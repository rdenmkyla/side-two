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
  yearSource: 'rolling-stone' | 'catalog' | 'deezer'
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

export function normalizeText(value: string): string {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

export function albumKey(title: string, artist: string): string {
  return `${normalizeText(title)}|${normalizeText(artist)}`
}

export function albumMatches(left: { id: string; title: string; artist: string }, right: { id: string; title: string; artist: string }): boolean {
  return left.id === right.id || albumKey(left.title, left.artist) === albumKey(right.title, right.artist)
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Request failed: ${url}`)
  return (await response.json()) as T
}

const UNCERTAIN_TITLE_PATTERN =
  /\b(remaster|remastered|deluxe|anniversary|expanded|edition|reissue|re-?issue|remix|remixes|live|greatest|best of|collection|anthology|compilation|bonus|special|mono|stereo|demo|demos|session|sessions)\b/i

export function validYear(year: string | null | undefined): string | null {
  if (!year) return null
  const match = /^(\d{4})(?:\D|$)/.exec(String(year).trim())
  if (!match) return null
  const value = Number(match[1])
  if (!Number.isFinite(value) || value < 1900 || value > new Date().getFullYear()) return null
  return match[1]
}

export function assessYear(
  title: string,
  year: string | null | undefined,
  source: Album['yearSource'],
): { year: string | null; yearUncertain: boolean } {
  const clean = validYear(year)
  if (!clean) return { year: null, yearUncertain: true }
  if (source === 'rolling-stone') return { year: clean, yearUncertain: false }
  const titleYears = title.match(/\b(19\d{2}|20\d{2})\b/g) ?? []
  const titleConflict = titleYears.some((value) => value !== clean)
  const suspicious = UNCERTAIN_TITLE_PATTERN.test(title)
  return { year: clean, yearUncertain: titleConflict || suspicious }
}

export async function loadAlbumPool(): Promise<Album[]> {
  const [catalog, bestResult] = await Promise.all([
    fetchJson<RawCatalog>('/catalog.json'),
    fetchJson<RawBest>('/best.json').catch(() => null),
  ])
  if (!catalog || !Array.isArray(catalog.albums) || catalog.albums.length === 0) {
    throw new Error('Invalid catalog')
  }
  const best: RawBest | null =
    bestResult && Array.isArray(bestResult.albums) ? bestResult : { source: '', albums: [] }

  const byId = new Map<string, Album>()
  const byKey = new Map<string, Album>()
  const albums: Album[] = []

  for (const entry of catalog.albums) {
    if (!entry || typeof entry.id !== 'string' || !entry.title || !entry.artist) continue
    if (byId.has(entry.id)) continue
    const yearInfo = assessYear(entry.title, entry.year, 'catalog')
    const album: Album = {
      id: entry.id,
      deezerId: entry.deezerId ?? null,
      title: entry.title,
      artist: entry.artist,
      year: yearInfo.year,
      kind: entry.kind === 'ep' ? 'ep' : 'album',
      coverUrl: entry.coverUrl ?? null,
      genres: Array.isArray(entry.genres) ? [...entry.genres] : [],
      nbTracks: entry.nbTracks ?? null,
      duration: entry.duration ?? null,
      spotifyUrl: directSpotifyUrl(entry.spotifyUrl),
      yearSource: 'catalog',
      yearUncertain: yearInfo.yearUncertain,
    }
    byId.set(album.id, album)
    const key = albumKey(album.title, album.artist)
    if (!byKey.has(key)) byKey.set(key, album)
    albums.push(album)
  }

  const sortedBest = [...best.albums].sort((left, right) => left.rank - right.rank)
  for (const item of sortedBest) {
    if (!item || !item.title || !item.artist) continue
    const key = albumKey(item.title, item.artist)
    let album = byId.get(item.id) ?? byKey.get(key)
    const original = assessYear(item.title, item.year, 'rolling-stone')
    if (!album) {
      album = {
        id: item.id,
        deezerId: item.deezerId ?? null,
        title: item.title,
        artist: item.artist,
        year: original.year,
        kind: item.kind === 'ep' ? 'ep' : 'album',
        coverUrl: item.coverUrl ?? null,
        genres: Array.isArray(item.genres) ? [...item.genres] : [],
        nbTracks: item.nbTracks ?? null,
        duration: item.duration ?? null,
        spotifyUrl: directSpotifyUrl(item.spotifyUrl),
        yearSource: 'rolling-stone',
        yearUncertain: original.yearUncertain,
      }
      byId.set(album.id, album)
      byKey.set(key, album)
      albums.push(album)
    } else {
      if (original.year) {
        album.year = original.year
        album.yearSource = 'rolling-stone'
        album.yearUncertain = false
      }
      if (!album.spotifyUrl && item.spotifyUrl) album.spotifyUrl = directSpotifyUrl(item.spotifyUrl)
      if (!album.coverUrl && item.coverUrl) album.coverUrl = item.coverUrl
      if (album.genres.length === 0 && Array.isArray(item.genres) && item.genres.length > 0) {
        album.genres = [...item.genres]
      }
    }
  }

  const yearsByKey = new Map<string, Set<string>>()
  for (const album of albums) {
    if (!album.year) continue
    const key = albumKey(album.title, album.artist)
    if (!yearsByKey.has(key)) yearsByKey.set(key, new Set())
    yearsByKey.get(key)?.add(album.year)
  }
  for (const album of albums) {
    if (album.yearSource === 'rolling-stone' && album.year) {
      album.yearUncertain = false
      continue
    }
    const yearInfo = assessYear(album.title, album.year, album.yearSource)
    album.year = yearInfo.year
    const duplicateYears = (yearsByKey.get(albumKey(album.title, album.artist))?.size ?? 0) > 1
    album.yearUncertain = yearInfo.yearUncertain || duplicateYears
  }

  albums.sort((left, right) => left.title.localeCompare(right.title) || left.id.localeCompare(right.id))
  return albums
}

export function filterAlbumsByGenres(albums: Album[], genres: string[]): Album[] {
  if (genres.length === 0) return albums
  const selected = new Set(genres)
  return albums.filter((album) => album.genres.some((genre) => selected.has(genre)) || album.genres.some((genre) => genres.some((chosen) => normalizeText(genre) === normalizeText(chosen))))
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

export function dateKeyLocal(date: Date): string {
  return dayKey(date)
}

export function pickAlbumForDate(albums: Album[], date: Date, salt = ''): Album | null {
  if (albums.length === 0) return null
  return albums[hashString(`${dayKey(date)}|${salt}`) % albums.length]
}

export function pickRandomAlbum(albums: Album[], excludeIds?: Set<string>): Album | null {
  if (albums.length === 0) return null
  if (albums.length === 1) return albums[0]
  let pick = albums[0]
  for (let attempt = 0; attempt < 16; attempt += 1) {
    pick = albums[Math.floor(Math.random() * albums.length)]
    if (!excludeIds?.has(pick.id)) return pick
  }
  return albums.find((album) => !excludeIds?.has(album.id)) ?? pick
}

export function displayYear(album: Album): string | null {
  if (album.yearUncertain) return null
  return album.year
}

export function kindLabel(album: Album): string {
  return album.kind === 'ep' ? 'EP' : 'Album'
}

export function genreLabel(album: Album): string {
  return album.genres.slice(0, 2).join(', ')
}

export function spotifySearchUrl(title: string, artist: string): string {
  return `https://open.spotify.com/search/${encodeURIComponent(`${title} ${artist}`)}`
}

export function directSpotifyUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const match = /^https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?album\/([A-Za-z0-9]+)(?:[?#].*)?$/.exec(value.trim())
  return match ? `https://open.spotify.com/album/${match[1]}` : null
}

export function spotifyUrlFor(album: Album): string {
  return directSpotifyUrl(album.spotifyUrl) ?? spotifySearchUrl(album.title, album.artist)
}

export function formatTodayId(date: Date): string {
  try {
    return new Intl.DateTimeFormat('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date)
  } catch {
    return dayKey(date)
  }
}

export function metaLine(album: Album): string {
  return [displayYear(album), kindLabel(album), genreLabel(album)].filter(Boolean).join(' \u00b7 ')
}

const LIVE_TITLE_PATTERNS: RegExp[] = [
  /\(\s*live\b/i,
  /\[\s*live\b/i,
  /\([^)]*\blive\b[^)]*\)/i,
  /\blive\s+(?:at|from|in|on|@|with)\b/i,
  /\blive\s+à\s+/i,
  /\blive\s+'?\d{2,4}\b/i,
  /\blive\s+(?:[A-Z][A-Za-z.]+\s+){1,4}'?\d{2,4}\b/,
  /\blive\s+\d{2}\s*\/\s*\d{2}\b/i,
  /\bunplugged\b/i,
  /\bin concert\b/i,
  /\bconcerts?\b/i,
  /\blive\s*!/i,
  /\blive\s*[.]?\s*$/i,
  /\blive\s+(?:album|concert|recording|recordings|sessions?|versions?|experience|ep|performance|tour)\b/i,
  /\blive\s*(?:&\s*\w|and\s+\w)/i,
  /\blive\s+(?:after|era|home|infinity|is|world|nude)\b/i,
  /\baudiotree live\b/i,
  /\bpresents live\b/i,
  /\bfestival live\b/i,
  /^\s*live[:\-–—]/i,
  /\blive\s*\.\.\./i,
  /\blive\s*\(/i,
  /\bl\.i\.v\.e\.?\b/i,
  /\balive\s+(?:19|20)\d{2}\b/i,
  /\bblues\s+alive\b/i,
  /\bit'?s\s+alive\b/i,
  /\bcovered:\s*alive\b/i,
  /\b(?:en|ao)\s+vivo\b/i,
  /\ben\s+directo\b/i,
  /\bacoustic\b/i,
  /\bsessions?\b/i,
]

export function isLiveTitle(title: string): boolean {
  const value = String(title ?? '')
  if (!value) return false
  if (/\b(?:to|you|shall|we|they|who|long|i|will)\s+live[.]?\s*$/i.test(value)) return false
  if (/\bacoustic\s+instruments\b/i.test(value)) return false
  return LIVE_TITLE_PATTERNS.some((pattern) => pattern.test(value))
}

const SOUNDTRACK_TITLE_PATTERNS: RegExp[] = [
  /\bsoundtracks?\b/i,
  /\bo\.?s\.?t\.?\b/i,
  /\bscore\b/i,
  /\bmusic\s+from\b/i,
  /\boriginal\s+score\b/i,
  /\b(?:original\s+)?(?:motion\s+picture|film|movie|television|tv|video\s+game|game)\s+score\b/i,
  /\b(?:original\s+)?cast\s+recording\b/i,
]

export function isSoundtrackTitle(title: string): boolean {
  const value = String(title ?? '')
  if (!value) return false
  return SOUNDTRACK_TITLE_PATTERNS.some((pattern) => pattern.test(value))
}

export function studioOnly(albums: Album[]): Album[] {
  return albums.filter((album) => !isLiveTitle(album.title) && !isSoundtrackTitle(album.title))
}
