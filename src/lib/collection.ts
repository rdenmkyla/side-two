import {
  albumMatches,
  assessYear,
  dateKeyLocal,
  filterAlbumsByGenres,
  pickAlbumForDate,
  pickRandomAlbum,
  validYear,
  type Album,
} from './albums'

export type CollectionState = {
  version: 1
  want: Album[]
  listened: Album[]
}

export type CollectionTarget = 'want' | 'listened'

export const COLLECTION_KEY = 'side-two:collection'
export const GENRES_KEY = 'side-two:today-genres'
export const DAILY_KEY = 'side-two:daily-picks'
export const SIMILAR_KEY = 'side-two:similar-cache'

const DAY_MS = 24 * 60 * 60 * 1000
const SIMILAR_TTL_MS = 7 * DAY_MS

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function normalizeAlbum(raw: unknown): Album | null {
  if (!isRecord(raw)) return null
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : ''
  const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : ''
  const artist = typeof raw.artist === 'string' && raw.artist.trim() ? raw.artist.trim() : ''
  if (!id || !title || !artist) return null
  const source: Album['yearSource'] =
    raw.yearSource === 'rolling-stone' || raw.yearSource === 'deezer' || raw.yearSource === 'catalog'
      ? raw.yearSource
      : 'catalog'
  const rawYear =
    typeof raw.year === 'string' || typeof raw.year === 'number' ? validYear(String(raw.year)) : null
  const assessed = assessYear(title, rawYear, source)
  const yearUncertain = source === 'rolling-stone' ? assessed.yearUncertain : raw.yearUncertain === true || assessed.yearUncertain
  const kind = raw.kind === 'ep' ? 'ep' : 'album'
  const genres = Array.isArray(raw.genres)
    ? [...new Set(raw.genres.filter((item): item is string => typeof item === 'string' && item.length > 0))]
    : []
  const deezerId =
    typeof raw.deezerId === 'string' && raw.deezerId
      ? raw.deezerId
      : typeof raw.deezerId === 'number'
        ? String(raw.deezerId)
        : id.startsWith('dz:')
          ? id.slice(3)
          : null
  return {
    id,
    deezerId,
    title,
    artist,
    year: assessed.year,
    kind,
    coverUrl: typeof raw.coverUrl === 'string' && raw.coverUrl ? raw.coverUrl : null,
    genres,
    nbTracks: typeof raw.nbTracks === 'number' ? raw.nbTracks : null,
    duration: typeof raw.duration === 'number' ? raw.duration : null,
    spotifyUrl: typeof raw.spotifyUrl === 'string' && raw.spotifyUrl ? raw.spotifyUrl : null,
    yearSource: source,
    yearUncertain,
  }
}

function emptyState(): CollectionState {
  return { version: 1, want: [], listened: [] }
}

function containsAlbum(list: Album[], album: Album): boolean {
  return list.some((item) => albumMatches(item, album))
}

function pushUnique(list: Album[], album: Album): Album[] {
  if (containsAlbum(list, album)) return list
  return [...list, album]
}

export function dedupeState(state: CollectionState): CollectionState {
  const listened: Album[] = []
  for (const album of state.listened) if (!containsAlbum(listened, album)) listened.push(album)
  const want: Album[] = []
  for (const album of state.want) {
    if (containsAlbum(listened, album) || containsAlbum(want, album)) continue
    want.push(album)
  }
  return { version: 1, want, listened }
}

function parseState(value: unknown, strict = true): CollectionState | null {
  if (!isRecord(value) || value.version !== 1) return null
  if (!Array.isArray(value.want) || !Array.isArray(value.listened)) return null
  const want: Album[] = []
  for (const item of value.want) {
    const album = normalizeAlbum(item)
    if (!album) {
      if (strict) return null
      continue
    }
    want.push(album)
  }
  const listened: Album[] = []
  for (const item of value.listened) {
    const album = normalizeAlbum(item)
    if (!album) {
      if (strict) return null
      continue
    }
    listened.push(album)
  }
  return dedupeState({ version: 1, want, listened })
}

function legacyAlbumFromSnapshot(raw: unknown): Album | null {
  if (!isRecord(raw)) return null
  const title = typeof raw.title === 'string' ? raw.title.trim() : ''
  const artist =
    typeof raw.artist === 'string'
      ? raw.artist.trim()
      : Array.isArray(raw.artists)
        ? raw.artists.filter((item): item is string => typeof item === 'string').join(', ')
        : ''
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : ''
  if (!id || !title || !artist) return null
  const source: Album['yearSource'] = 'catalog'
  const yearInfo = assessYear(
    title,
    typeof raw.year === 'string' || typeof raw.year === 'number' ? String(raw.year) : null,
    source,
  )
  const genres = Array.isArray(raw.genres)
    ? raw.genres.filter((item): item is string => typeof item === 'string' && item.length > 0)
    : typeof raw.genre === 'string' && raw.genre
      ? [raw.genre]
      : []
  return {
    id,
    deezerId: typeof raw.deezerId === 'string' ? raw.deezerId : id.startsWith('dz:') ? id.slice(3) : null,
    title,
    artist,
    year: yearInfo.year,
    kind: raw.kind === 'ep' ? 'ep' : 'album',
    coverUrl: typeof raw.coverUrl === 'string' ? raw.coverUrl : null,
    genres,
    nbTracks: typeof raw.nbTracks === 'number' ? raw.nbTracks : null,
    duration: typeof raw.duration === 'number' ? raw.duration : null,
    spotifyUrl: typeof raw.spotifyUrl === 'string' ? raw.spotifyUrl : null,
    yearSource: source,
    yearUncertain: yearInfo.yearUncertain,
  }
}

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function migrateLegacyCollection(pool: Album[]): CollectionState {
  const byId = new Map(pool.map((album) => [album.id, album]))
  const state = emptyState()

  const add = (album: Album | null, target: CollectionTarget) => {
    if (!album) return
    if (target === 'listened') {
      state.want = state.want.filter((item) => !albumMatches(item, album))
      state.listened = pushUnique(state.listened, album)
    } else {
      if (containsAlbum(state.listened, album)) return
      state.want = pushUnique(state.want, album)
    }
  }

  // Old v5-v9 profile: queue = want to listen, collection = listened.
  const profile = readJson('side-two:profile')
  if (isRecord(profile)) {
    if (Array.isArray(profile.queue)) {
      for (const id of profile.queue) {
        if (typeof id === 'string') add(byId.get(id) ?? null, 'want')
      }
    }
    if (Array.isArray(profile.collection)) {
      for (const id of profile.collection) {
        if (typeof id === 'string') add(byId.get(id) ?? null, 'listened')
      }
    }
  }

  // Old v2 store: entries with status queued/heard.
  const v2 = readJson('side-two:v2')
  if (isRecord(v2) && isRecord(v2.entries)) {
    for (const entry of Object.values(v2.entries)) {
      if (!isRecord(entry)) continue
      const album = legacyAlbumFromSnapshot(entry.album)
      if (!album) continue
      if (entry.status === 'heard') add(album, 'listened')
      else if (entry.status === 'queued') add(album, 'want')
    }
  }

  // Old saved items (array of album snapshots).
  const saved = readJson('side-two:saved-items')
  if (Array.isArray(saved)) {
    for (const item of saved) add(legacyAlbumFromSnapshot(item), 'want')
  }

  // Old search history albums.
  const history = readJson('side-two:search-history')
  if (Array.isArray(history)) {
    for (const item of history) {
      if (isRecord(item) && item.type === 'album') add(legacyAlbumFromSnapshot(item.album), 'want')
    }
  }

  // Old v1 library IDs (best effort: resolve by id from pool).
  const v1 = readJson('side-two:v1')
  if (isRecord(v1)) {
    for (const [key, target] of [
      ['saved', 'want'],
      ['liked', 'want'],
      ['heard', 'listened'],
    ] as [string, CollectionTarget][]) {
      const ids = v1[key]
      if (!Array.isArray(ids)) continue
      for (const id of ids) if (typeof id === 'string') add(byId.get(id) ?? null, target)
    }
  }

  return dedupeState(state)
}

export function readCollection(pool: Album[]): CollectionState {
  let rawText: string | null
  try {
    rawText = localStorage.getItem(COLLECTION_KEY)
  } catch {
    rawText = null
  }
  if (rawText) {
    let raw: unknown
    try {
      raw = JSON.parse(rawText)
    } catch {
      raw = null
    }
    const parsed = parseState(raw, false)
    if (parsed) return parsed
    const migrated = migrateLegacyCollection(pool)
    if (migrated.want.length > 0 || migrated.listened.length > 0) {
      try {
        const backupKey = `${COLLECTION_KEY}:backup`
        if (!localStorage.getItem(backupKey)) localStorage.setItem(backupKey, rawText)
      } catch {
        // ignore quota errors
      }
      writeCollection(migrated)
      return migrated
    }
    return emptyState()
  }
  const migrated = migrateLegacyCollection(pool)
  writeCollection(migrated)
  return migrated
}

export function writeCollection(state: CollectionState): void {
  try {
    localStorage.setItem(COLLECTION_KEY, JSON.stringify(state))
  } catch {
    // Storage unavailable; keep working in memory.
  }
}

export function inWant(state: CollectionState, album: Album): boolean {
  return containsAlbum(state.want, album)
}

export function inListened(state: CollectionState, album: Album): boolean {
  return containsAlbum(state.listened, album)
}

export function collectionStatus(state: CollectionState, album: Album): CollectionTarget | null {
  if (inListened(state, album)) return 'listened'
  if (inWant(state, album)) return 'want'
  return null
}

function withoutAlbum(list: Album[], album: Album): Album[] {
  return list.filter((item) => !albumMatches(item, album))
}

export function removeFromCollection(state: CollectionState, album: Album): CollectionState {
  return dedupeState({
    version: 1,
    want: withoutAlbum(state.want, album),
    listened: withoutAlbum(state.listened, album),
  })
}

export function moveAlbumTo(state: CollectionState, album: Album, target: CollectionTarget): CollectionState {
  const cleaned = removeFromCollection(state, album)
  if (target === 'listened') return { ...cleaned, listened: [album, ...cleaned.listened] }
  return { ...cleaned, want: [album, ...cleaned.want] }
}

export function addAlbumTo(state: CollectionState, album: Album, target: CollectionTarget): { state: CollectionState; status: 'added' | 'exists' } {
  const existing = collectionStatus(state, album)
  if (existing) return { state, status: 'exists' }
  return { state: moveAlbumTo(state, album, target), status: 'added' }
}

export function toggleWant(state: CollectionState, album: Album): CollectionState {
  if (inWant(state, album)) return removeFromCollection(state, album)
  return moveAlbumTo(state, album, 'want')
}

// ----- Export / Import -----

export function serializeCollection(state: CollectionState): string {
  return JSON.stringify(
    {
      app: 'side-two',
      version: 1,
      exportedAt: new Date().toISOString(),
      want: state.want,
      listened: state.listened,
    },
    null,
    2,
  )
}

export function parseImport(text: string): { ok: true; state: CollectionState } | { ok: false; error: string } {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, error: 'File is not valid JSON.' }
  }
  if (!isRecord(parsed)) return { ok: false, error: 'Collection file is invalid.' }
  if (parsed.version !== 1) return { ok: false, error: 'Unsupported collection file version.' }
  if (!Array.isArray(parsed.want) || !Array.isArray(parsed.listened)) {
    return { ok: false, error: 'Collection file must include want and listened lists.' }
  }
  const state = parseState(parsed)
  if (!state) return { ok: false, error: 'Collection file contains an invalid album.' }
  return { ok: true, state }
}

export function mergeCollection(
  current: CollectionState,
  incoming: CollectionState,
): { state: CollectionState; added: number; skipped: number } {
  let want = [...current.want]
  let listened = [...current.listened]
  let added = 0
  let skipped = 0

  const tryAdd = (album: Album, target: CollectionTarget) => {
    const exists = containsAlbum(want, album) || containsAlbum(listened, album)
    if (exists) {
      skipped += 1
      return
    }
    if (target === 'listened') listened = [...listened, album]
    else want = [...want, album]
    added += 1
  }

  for (const album of incoming.want) tryAdd(album, 'want')
  for (const album of incoming.listened) tryAdd(album, 'listened')

  return { state: dedupeState({ version: 1, want, listened }), added, skipped }
}

// ----- Genre filter persistence -----

export function readGenreFilter(): string[] {
  const raw = readJson(GENRES_KEY)
  if (!Array.isArray(raw)) return []
  return [...new Set(raw.filter((item): item is string => typeof item === 'string' && item.length > 0))]
}

export function writeGenreFilter(genres: string[]): void {
  try {
    localStorage.setItem(GENRES_KEY, JSON.stringify(genres))
  } catch {
    // ignore
  }
}

export function genresKey(genres: string[]): string {
  return genres.length === 0 ? 'all' : [...genres].sort((left, right) => left.localeCompare(right)).join('|')
}

// ----- Daily pick persistence -----

type DailyMap = Record<string, Record<string, string>>

function readDailyMap(): DailyMap {
  const raw = readJson(DAILY_KEY)
  if (!isRecord(raw)) return {}
  const result: DailyMap = {}
  for (const [date, entries] of Object.entries(raw)) {
    if (!isRecord(entries)) continue
    const clean: Record<string, string> = {}
    for (const [filter, id] of Object.entries(entries)) {
      if (typeof id === 'string' && id) clean[filter] = id
    }
    result[date] = clean
  }
  return result
}

export function getStoredDailyId(date: Date, genres: string[]): string | null {
  const map = readDailyMap()
  return map[dateKeyLocal(date)]?.[genresKey(genres)] ?? null
}

export function setStoredDailyId(date: Date, genres: string[], albumId: string | null): void {
  const map = readDailyMap()
  const key = dateKeyLocal(date)
  const filter = genresKey(genres)
  const entry = { ...(map[key] ?? {}) }
  if (albumId) entry[filter] = albumId
  else delete entry[filter]
  map[key] = entry
  const dates = Object.keys(map).sort()
  while (dates.length > 16) {
    const oldest = dates.shift()
    if (oldest) delete map[oldest]
  }
  try {
    localStorage.setItem(DAILY_KEY, JSON.stringify(map))
  } catch {
    // ignore
  }
}

export function emptyReasonFor(result: DailyPickResult): 'no-match' | 'all-listened' | null {
  if (result.album) return null
  return result.reason === 'no-match' ? 'no-match' : 'all-listened'
}

export type DailyPickResult = {
  album: Album | null
  reason: 'ok' | 'no-match' | 'all-listened'
  filterEmpty: boolean
}

export function chooseDailyAlbum(pool: Album[], date: Date, genres: string[], state: CollectionState): DailyPickResult {
  const filtered = filterAlbumsByGenres(pool, genres)
  if (filtered.length === 0) return { album: null, reason: 'no-match', filterEmpty: genres.length > 0 }
  const storedId = getStoredDailyId(date, genres)
  const stored = storedId ? pool.find((album) => album.id === storedId) : null
  if (stored && filtered.some((album) => album.id === stored.id) && !inListened(state, stored)) {
    return { album: stored, reason: 'ok', filterEmpty: genres.length > 0 }
  }
  const available = filtered.filter((album) => !inListened(state, album))
  if (available.length === 0) return { album: null, reason: 'all-listened', filterEmpty: genres.length > 0 }
  const pick = pickAlbumForDate(available, date, genresKey(genres))
  if (pick) setStoredDailyId(date, genres, pick.id)
  return { album: pick, reason: 'ok', filterEmpty: genres.length > 0 }
}

export function pickNextUnlistened(pool: Album[], genres: string[], state: CollectionState, excludeId?: string): Album | null {
  const available = filterAlbumsByGenres(pool, genres).filter(
    (album) => !inListened(state, album) && album.id !== excludeId,
  )
  if (available.length === 0) return null
  return pickRandomAlbum(available, excludeId ? new Set([excludeId]) : undefined)
}

// ----- Similar cache -----

type SimilarCacheEntry = { at: number; items: Album[] }

function readSimilarMap(): Record<string, SimilarCacheEntry> {
  const raw = readJson(SIMILAR_KEY)
  if (!isRecord(raw)) return {}
  const result: Record<string, SimilarCacheEntry> = {}
  for (const [key, value] of Object.entries(raw)) {
    if (!isRecord(value) || typeof value.at !== 'number' || !Array.isArray(value.items)) continue
    const items = value.items.map(normalizeAlbum).filter((item): item is Album => Boolean(item))
    if (items.length > 0) result[key] = { at: value.at, items }
  }
  return result
}

export function readSimilarCache(sourceId: string): Album[] | null {
  const entry = readSimilarMap()[sourceId]
  if (!entry) return null
  if (Date.now() - entry.at > SIMILAR_TTL_MS) return null
  return entry.items
}

export function readStaleSimilarCache(sourceId: string): Album[] | null {
  return readSimilarMap()[sourceId]?.items ?? null
}

export function writeSimilarCache(sourceId: string, items: Album[]): void {
  const map = readSimilarMap()
  map[sourceId] = { at: Date.now(), items }
  const entries = Object.entries(map).sort((left, right) => right[1].at - left[1].at)
  while (entries.length > 40) {
    const [oldestKey] = entries.pop() ?? []
    if (oldestKey) delete map[oldestKey]
  }
  try {
    localStorage.setItem(SIMILAR_KEY, JSON.stringify(map))
  } catch {
    // ignore quota errors
  }
}
