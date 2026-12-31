import type { CatalogAlbum } from './catalog'

export type Rating = 'like' | 'ok' | 'dislike'
export type EntryStatus = 'queued' | 'heard'

export type Entry = {
  album: CatalogAlbum
  status: EntryStatus
  rating?: Rating
  note?: string
  addedAt: string
  heardAt?: string
}

export type Store = { version: 2; entries: Record<string, Entry> }

export type LibraryState = {
  heard: string[]
  saved: string[]
  disliked: string[]
  liked: string[]
}

export const STORAGE_KEY = 'side-two:v2'
export const LEGACY_LIBRARY_KEY = 'side-two:v1'
export const LEGACY_SAVED_ITEMS_KEY = 'side-two:saved-items'

function emptyStore(): Store {
  return { version: 2, entries: {} }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function isCatalogAlbum(value: unknown): value is CatalogAlbum {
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

export function readLegacyLibrary(): LibraryState {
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

export function readSavedItems(): CatalogAlbum[] {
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
 * - saved -> queued, heard -> heard, liked/disliked -> rating
 * - Kunci lama tidak pernah dihapus/diubah; ID tanpa detail album tetap di sana.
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

export function readStore(): Store {
  return migrateLegacy()
}

export function writeStore(store: Store): void {
  writeStoreRaw({ version: 2, entries: store.entries })
}

function updateStore(update: (entries: Record<string, Entry>) => boolean): Store {
  const store = readStore()
  const entries = { ...store.entries }
  if (update(entries)) writeStoreRaw({ version: 2, entries })
  return { version: 2, entries }
}

export function entryFor(store: Store, id: string): Entry | undefined {
  return store.entries[id]
}

export function toggleQueued(album: CatalogAlbum): Store {
  return updateStore((entries) => {
    const existing = entries[album.id]
    if (existing) {
      if (existing.status === 'queued') {
        delete entries[album.id]
        return true
      }
      // Sudah di Rak: jangan turunkan status.
      return false
    }
    entries[album.id] = {
      album: normalizeAlbum(album),
      status: 'queued',
      addedAt: new Date().toISOString(),
    }
    return true
  })
}

export function saveToQueue(album: CatalogAlbum): Store {
  return updateStore((entries) => {
    if (entries[album.id]) return false
    entries[album.id] = {
      album: normalizeAlbum(album),
      status: 'queued',
      addedAt: new Date().toISOString(),
    }
    return true
  })
}

export function markHeard(album: CatalogAlbum): Store {
  return updateStore((entries) => {
    const existing = entries[album.id]
    const now = new Date().toISOString()
    if (existing) {
      if (existing.status === 'heard' && existing.album.coverUrl === album.coverUrl) return false
      entries[album.id] = {
        ...existing,
        album: { ...existing.album, ...album },
        status: 'heard',
        heardAt: existing.heardAt ?? now,
      }
      return true
    }
    entries[album.id] = {
      album: normalizeAlbum(album),
      status: 'heard',
      addedAt: now,
      heardAt: now,
    }
    return true
  })
}

export function updateNote(id: string, rating: Rating | undefined, note: string): Store {
  return updateStore((entries) => {
    const existing = entries[id]
    if (!existing) return false
    const cleanNote = note.trim().slice(0, 140)
    const next: Entry = { ...existing }
    if (rating) next.rating = rating
    else delete next.rating
    if (cleanNote) next.note = cleanNote
    else delete next.note
    entries[id] = next
    return true
  })
}

export function removeEntry(id: string): Store {
  return updateStore((entries) => {
    if (!entries[id]) return false
    delete entries[id]
    return true
  })
}

export function restoreEntry(entry: Entry): Store {
  return updateStore((entries) => {
    if (entries[entry.album.id]) return false
    entries[entry.album.id] = entry
    return true
  })
}

export function listEntries(store: Store, status: EntryStatus): Entry[] {
  const list = Object.values(store.entries).filter((entry) => entry.status === status)
  if (status === 'heard') {
    list.sort((a, b) => (b.heardAt ?? b.addedAt).localeCompare(a.heardAt ?? a.addedAt))
  } else {
    list.sort((a, b) => b.addedAt.localeCompare(a.addedAt))
  }
  return list
}

export function exportStore(): string {
  return JSON.stringify({ version: 2, entries: readStore().entries }, null, 2)
}

export function isExportPayload(value: unknown): value is Store {
  if (!isRecord(value) || value.version !== 2 || !isRecord(value.entries)) return false
  return Object.values(value.entries).every(isEntry)
}

export function mergeStore(incoming: Store): { store: Store; added: number; kept: number } {
  let added = 0
  let kept = 0
  const store = updateStore((entries) => {
    let changed = false
    for (const [key, raw] of Object.entries(incoming.entries)) {
      const entry: Entry = { ...raw, album: normalizeAlbum(raw.album) }
      const albumKey = entry.album.id
      const existing = entries[albumKey] ?? entries[key]
      if (!existing) {
        entries[albumKey] = entry
        added += 1
        changed = true
        continue
      }
      kept += 1
      // Gabung tanpa menimpa isi yang sudah ada.
      const merged: Entry = { ...existing }
      let entryChanged = false
      if (existing.status !== 'heard' && entry.status === 'heard') {
        merged.status = 'heard'
        merged.heardAt = existing.heardAt ?? entry.heardAt ?? new Date().toISOString()
        entryChanged = true
      }
      if (!existing.rating && entry.rating) {
        merged.rating = entry.rating
        entryChanged = true
      }
      if (!existing.note && entry.note) {
        merged.note = entry.note.slice(0, 140)
        entryChanged = true
      }
      if (entryChanged) {
        entries[albumKey] = merged
        changed = true
      }
    }
    return changed
  })
  return { store, added, kept }
}

// ---------- Kompatibilitas v1 (dipakai sementara sebelum halaman v2 selesai) ----------

function writeLegacyLibrary(state: LibraryState): void {
  try {
    localStorage.setItem(LEGACY_LIBRARY_KEY, JSON.stringify(state))
  } catch {
    // abaikan
  }
}

function addId(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids : [...ids, id]
}

function removeId(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((item) => item !== id) : ids
}

function commitLegacy(next: LibraryState): LibraryState {
  writeLegacyLibrary(next)
  return next
}

export function readLibrary(): LibraryState {
  return readLegacyLibrary()
}

export function toggleSaved(id: string): LibraryState {
  const library = readLibrary()
  const saved = library.saved.includes(id)
    ? removeId(library.saved, id)
    : [id, ...library.saved.filter((item) => item !== id)]
  return commitLegacy({ ...library, saved })
}

export function toggleHeard(id: string): LibraryState {
  const library = readLibrary()
  const heard = library.heard.includes(id) ? removeId(library.heard, id) : addId(library.heard, id)
  return commitLegacy({ ...library, heard })
}

export function toggleLiked(id: string): LibraryState {
  const library = readLibrary()
  if (library.liked.includes(id)) {
    return commitLegacy({ ...library, liked: removeId(library.liked, id) })
  }
  return commitLegacy({
    ...library,
    liked: addId(library.liked, id),
    disliked: removeId(library.disliked, id),
  })
}

export function toggleDisliked(id: string): LibraryState {
  const library = readLibrary()
  if (library.disliked.includes(id)) {
    return commitLegacy({ ...library, disliked: removeId(library.disliked, id) })
  }
  return commitLegacy({
    ...library,
    disliked: addId(library.disliked, id),
    liked: removeId(library.liked, id),
  })
}

function writeLegacySavedItems(items: CatalogAlbum[]): void {
  try {
    localStorage.setItem(LEGACY_SAVED_ITEMS_KEY, JSON.stringify(items))
  } catch {
    // abaikan
  }
}

export function rememberSavedAlbum(album: CatalogAlbum): void {
  const items = readSavedItems()
  writeLegacySavedItems([album, ...items.filter((item) => item.id !== album.id)])
}

export function forgetSavedAlbum(id: string): void {
  writeLegacySavedItems(readSavedItems().filter((item) => item.id !== id))
}
