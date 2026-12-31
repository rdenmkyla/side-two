type CatalogAlbum = {
  id: string
  deezerId: string | null
  title: string
  artists: string[]
  year: string | null
  genre: string | null
  kind: 'album' | 'ep'
  coverUrl: string | null
  spotifyUrl: string | null
  spotifyId: string | null
  releaseDate?: string | null
}
type Rating = 'like' | 'ok' | 'dislike'
type EntryStatus = 'queued' | 'heard'

type Entry = {
  album: CatalogAlbum
  status: EntryStatus
  rating?: Rating
  note?: string
  addedAt: string
  heardAt?: string
}

type Store = { version: 2; entries: Record<string, Entry> }

type LibraryState = {
  heard: string[]
  saved: string[]
  disliked: string[]
  liked: string[]
}

const STORAGE_KEY = 'side-two:v2'
const LEGACY_LIBRARY_KEY = 'side-two:v1'
const LEGACY_SAVED_ITEMS_KEY = 'side-two:saved-items'

function emptyStore(): Store {
  return { version: 2, entries: {} }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function isCatalogAlbum(value: unknown): value is CatalogAlbum {
  if (!isRecord(value)) return false
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.title === 'string' &&
    value.title.length > 0 &&
    Array.isArray(value.artists) &&
    value.artists.every((artist) => typeof artist === 'string')
  )
}

function normalizeAlbum(value: CatalogAlbum): CatalogAlbum {
  return {
    id: value.id,
    deezerId: typeof value.deezerId === 'string' ? value.deezerId : null,
    title: value.title,
    artists: value.artists,
    year: typeof value.year === 'string' ? value.year : null,
    genre: typeof value.genre === 'string' ? value.genre : null,
    kind: value.kind === 'ep' ? 'ep' : 'album',
    coverUrl: typeof value.coverUrl === 'string' ? value.coverUrl : null,
    spotifyUrl: typeof value.spotifyUrl === 'string' ? value.spotifyUrl : null,
    spotifyId: typeof value.spotifyId === 'string' ? value.spotifyId : null,
    releaseDate: typeof value.releaseDate === 'string' ? value.releaseDate : null,
  }
}

function isRating(value: unknown): value is Rating {
  return value === 'like' || value === 'ok' || value === 'dislike'
}

function isEntry(value: unknown): value is Entry {
  if (!isRecord(value)) return false
  if (!isCatalogAlbum(value.album)) return false
  if (value.status !== 'queued' && value.status !== 'heard') return false
  if (typeof value.addedAt !== 'string' || value.addedAt.length === 0) return false
  if (value.rating !== undefined && !isRating(value.rating)) return false
  if (value.note !== undefined && typeof value.note !== 'string') return false
  if (value.heardAt !== undefined && typeof value.heardAt !== 'string') return false
  return true
}

function readRawStore(): Store | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || parsed.version !== 2 || !isRecord(parsed.entries)) return null
    const entries: Record<string, Entry> = {}
    for (const [key, value] of Object.entries(parsed.entries)) {
      if (isEntry(value)) entries[key] = { ...value, album: normalizeAlbum(value.album) }
    }
    return { version: 2, entries }
  } catch {
    return null
  }
}

function writeStoreRaw(store: Store): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
  } catch {
    // Penyimpanan lokal tidak tersedia; perubahan tetap berlaku selama sesi.
  }
}

function pickIds(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && item.length > 0)
}

function readLegacyLibrary(): LibraryState {
  try {
    const raw = localStorage.getItem(LEGACY_LIBRARY_KEY)
    if (!raw) return { heard: [], saved: [], disliked: [], liked: [] }
    const parsed = JSON.parse(raw) as Partial<LibraryState>
    return {
      heard: pickIds(parsed.heard),
      saved: pickIds(parsed.saved),
      disliked: pickIds(parsed.disliked),
      liked: pickIds(parsed.liked),
    }
  } catch {
    return { heard: [], saved: [], disliked: [], liked: [] }
  }
}

function readSavedItems(): CatalogAlbum[] {
  try {
    const raw = localStorage.getItem(LEGACY_SAVED_ITEMS_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isCatalogAlbum).map(normalizeAlbum)
  } catch {
    return []
  }
}

function collectLegacyAlbums(): CatalogAlbum[] {
  const albums: CatalogAlbum[] = []
  const seen = new Set<string>()
  const add = (value: unknown) => {
    if (!isCatalogAlbum(value)) return
    const album = normalizeAlbum(value)
    if (seen.has(album.id)) return
    seen.add(album.id)
    albums.push(album)
  }

  for (const album of readSavedItems()) add(album)

  // Detail album dari histori pencarian Explore v1: [{ type: 'artist' | 'album', album? }]
  try {
    const raw = localStorage.getItem('side-two:search-history')
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (isRecord(item) && item.type === 'album') add(item.album)
        }
      }
    }
  } catch {
    // abaikan
  }

  // Detail album dari rekomendasi aktif v1: { recommendation: { album } }
  try {
    const raw = localStorage.getItem('side-two:active')
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (isRecord(parsed) && isRecord(parsed.recommendation)) add(parsed.recommendation.album)
    }
  } catch {
    // abaikan
  }

  return albums
}

function buildLookup(albums: CatalogAlbum[]): Map<string, CatalogAlbum> {
  const lookup = new Map<string, CatalogAlbum>()
  for (const album of albums) {
    lookup.set(album.id, album)
    if (album.spotifyId) {
      lookup.set(album.spotifyId, album)
      lookup.set(`sp:${album.spotifyId}`, album)
    }
    if (album.deezerId) {
      lookup.set(`dz:${album.deezerId}`, album)
      lookup.set(album.deezerId, album)
    }
  }
  return lookup
}

/**
 * Migrasi idempoten dari kunci lama ke `side-two:v2`.
 * Kunci lama tidak pernah dihapus/diubah; data pengguna dipertahankan.
 */
export function migrateLegacy(now: string = new Date().toISOString()): Store {
  const rawStore = readRawStore()
  const current = rawStore ?? emptyStore()
  const entries: Record<string, Entry> = { ...current.entries }
  let changed = rawStore === null

  const library = readLegacyLibrary()
  const lookup = buildLookup([...collectLegacyAlbums(), ...Object.values(entries).map((entry) => entry.album)])

  const apply = (id: string, source: 'saved' | 'heard' | 'liked' | 'disliked'): void => {
    const album = lookup.get(id)
    if (!album) return
    const key = album.id
    let entry = entries[key]

    if (!entry) {
      if (source === 'liked' || source === 'disliked') {
        entry = {
          album,
          status: 'queued',
          addedAt: now,
          rating: source === 'liked' ? 'like' : 'dislike',
        }
      } else if (source === 'heard') {
        entry = { album, status: 'heard', addedAt: now, heardAt: now }
      } else {
        entry = { album, status: 'queued', addedAt: now }
      }
      entries[key] = entry
      changed = true
      return
    }

    if (source === 'heard' && entry.status !== 'heard') {
      entry = { ...entry, status: 'heard', heardAt: entry.heardAt ?? now }
      entries[key] = entry
      changed = true
    }

    if ((source === 'liked' || source === 'disliked') && !entry.rating) {
      const rating: Rating = source === 'liked' ? 'like' : 'dislike'
      entries[key] = { ...entry, rating }
      changed = true
    }
  }

  library.saved.forEach((id) => apply(id, 'saved'))
  library.heard.forEach((id) => apply(id, 'heard'))
  library.liked.forEach((id) => apply(id, 'liked'))
  library.disliked.forEach((id) => apply(id, 'disliked'))

  const next: Store = { version: 2, entries }
  if (changed) writeStoreRaw(next)
  return next
}