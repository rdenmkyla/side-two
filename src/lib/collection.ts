import {
  albumKey,
  albumMatches,
  assessYear,
  directSpotifyUrl,
  filterAlbumsByGenres,
  normalizeText,
  pickRandomAlbum,
  validYear,
  type Album,
} from './albums.ts'

export type CollectionState = {
  version: 1
  want: Album[]
  listened: Album[]
}

export type CollectionTarget = 'want' | 'listened'

export const COLLECTION_KEY = 'side-two:collection'
export const GENRES_KEY = 'side-two:today-genres'
export const LAST_PICKS_KEY = 'side-two:last-picks'
export const LAST_GENRES_KEY = 'side-two:last-genres'
export const STUDIO_ONLY_KEY = 'side-two:studio-only'
export const OPEN_HISTORY_KEY = 'side-two:open-history'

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
    spotifyUrl: directSpotifyUrl(raw.spotifyUrl),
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
    spotifyUrl: directSpotifyUrl(raw.spotifyUrl),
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

export function hydrateCollectionWithPool(
  state: CollectionState,
  pool: Album[],
): { state: CollectionState; changed: boolean } {
  const byId = new Map<string, Album>()
  const byKey = new Map<string, Album>()
  for (const album of pool) {
    byId.set(album.id, album)
    const key = albumKey(album.title, album.artist)
    if (!byKey.has(key)) byKey.set(key, album)
  }
  let changed = false
  const hydrate = (album: Album): Album => {
    const match = byId.get(album.id) ?? byKey.get(albumKey(album.title, album.artist))
    const spotifyUrl = directSpotifyUrl(album.spotifyUrl) ?? directSpotifyUrl(match?.spotifyUrl)
    const coverUrl = album.coverUrl ?? match?.coverUrl ?? null
    const genres = album.genres.length > 0 ? album.genres : match?.genres?.length ? [...match.genres] : album.genres
    const year = album.year ?? match?.year ?? null
    const yearSource = album.year ? album.yearSource : match?.yearSource ?? album.yearSource
    const yearUncertain = album.year ? album.yearUncertain : match?.yearUncertain ?? album.yearUncertain
    if (
      spotifyUrl !== album.spotifyUrl ||
      coverUrl !== album.coverUrl ||
      genres !== album.genres ||
      year !== album.year ||
      yearSource !== album.yearSource ||
      yearUncertain !== album.yearUncertain
    ) {
      changed = true
      return { ...album, spotifyUrl, coverUrl, genres, year, yearSource, yearUncertain }
    }
    return album
  }
  const want = state.want.map(hydrate)
  const listened = state.listened.map(hydrate)
  return { state: changed ? { version: 1, want, listened } : state, changed }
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
    if (parsed) {
      const hydrated = hydrateCollectionWithPool(parsed, pool)
      if (hydrated.changed) writeCollection(hydrated.state)
      return hydrated.state
    }
    const migrated = hydrateCollectionWithPool(migrateLegacyCollection(pool), pool).state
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
  const migrated = hydrateCollectionWithPool(migrateLegacyCollection(pool), pool).state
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

// ----- Studio-only filter persistence (default ON) -----

export function readStudioOnly(): boolean {
  const raw = readJson(STUDIO_ONLY_KEY)
  return raw !== false
}

export function writeStudioOnly(value: boolean): void {
  try {
    localStorage.setItem(STUDIO_ONLY_KEY, JSON.stringify(value))
  } catch {
    // ignore
  }
}

// ----- Recently opened albums (History) -----

export function readOpenHistory(): Album[] {
  const raw = readJson(OPEN_HISTORY_KEY)
  if (!Array.isArray(raw)) return []
  const result: Album[] = []
  for (const item of raw) {
    const album = normalizeAlbum(item)
    if (!album) continue
    if (result.some((existing) => albumMatches(existing, album))) continue
    result.push(album)
    if (result.length >= 100) break
  }
  return result
}

export function writeOpenHistory(albums: Album[]): void {
  try {
    localStorage.setItem(OPEN_HISTORY_KEY, JSON.stringify(albums.slice(0, 100)))
  } catch {
    // ignore
  }
}

export function addOpenHistory(album: Album, current?: Album[]): Album[] {
  const base = current ?? readOpenHistory()
  const next = [album, ...base.filter((item) => !albumMatches(item, album))].slice(0, 100)
  writeOpenHistory(next)
  return next
}
export function genresKey(genres: string[]): string {
  return genres.length === 0 ? 'all' : [...genres].sort((left, right) => left.localeCompare(right)).join('|')
}

// ----- Last shown pick (agar setiap buka app albumnya berbeda) -----

function readLastPicks(): Record<string, string> {
  const raw = readJson(LAST_PICKS_KEY)
  if (!isRecord(raw)) return {}
  const result: Record<string, string> = {}
  for (const [filter, id] of Object.entries(raw)) {
    if (typeof id === 'string' && id) result[filter] = id
  }
  return result
}

export function getLastPickId(genres: string[]): string | null {
  return readLastPicks()[genresKey(genres)] ?? null
}

export function setLastPickId(genres: string[], albumId: string): void {
  const map = readLastPicks()
  map[genresKey(genres)] = albumId
  const entries = Object.entries(map)
  while (entries.length > 60) {
    const [oldestKey] = entries.shift() ?? []
    if (oldestKey) delete map[oldestKey]
  }
  try {
    localStorage.setItem(LAST_PICKS_KEY, JSON.stringify(map))
  } catch {
    // ignore quota errors
  }
}

function readLastGenres(): Record<string, string> {
  const raw = readJson(LAST_GENRES_KEY)
  if (!isRecord(raw)) return {}
  const result: Record<string, string> = {}
  for (const [filter, genre] of Object.entries(raw)) {
    if (typeof genre === 'string' && genre) result[filter] = genre
  }
  return result
}

export function getLastGenre(genres: string[]): string | null {
  return readLastGenres()[genresKey(genres)] ?? null
}

export function setLastGenre(genres: string[], genre: string | null): void {
  const map = readLastGenres()
  const filter = genresKey(genres)
  if (genre) map[filter] = genre
  else delete map[filter]
  const entries = Object.entries(map)
  while (entries.length > 60) {
    const [oldestKey] = entries.shift() ?? []
    if (oldestKey) delete map[oldestKey]
  }
  try {
    localStorage.setItem(LAST_GENRES_KEY, JSON.stringify(map))
  } catch {
    // ignore quota errors
  }
}

type GenreGroup = { label: string; albums: Album[] }

export function pickBalancedFromAvailable(
  available: Album[],
  selectedGenres: string[],
  excludeId?: string,
  previousGenre?: string | null,
): Album | null {
  if (available.length === 0) return null
  const selectedKeys = selectedGenres.length > 0 ? new Set(selectedGenres.map((genre) => normalizeText(genre))) : null
  const groups = new Map<string, GenreGroup>()
  for (const album of available) {
    for (const genre of album.genres) {
      const key = normalizeText(genre)
      if (!key) continue
      if (selectedKeys && !selectedKeys.has(key)) continue
      const group = groups.get(key) ?? { label: genre, albums: [] }
      if (!group.albums.some((item) => item.id === album.id)) group.albums.push(album)
      groups.set(key, group)
    }
  }
  const fallbackPool = excludeId ? available.filter((album) => album.id !== excludeId) : available
  const keys = [...groups.keys()].filter((key) =>
    (groups.get(key)?.albums ?? []).some((album) => !excludeId || album.id !== excludeId),
  )
  if (keys.length === 0) {
    return pickRandomAlbum(fallbackPool.length > 0 ? fallbackPool : available)
  }
  const previousKey = previousGenre ? normalizeText(previousGenre) : ''
  const candidateKeys = previousKey && keys.length > 1 ? keys.filter((key) => key !== previousKey) : keys
  const chosenKey = candidateKeys[Math.floor(Math.random() * candidateKeys.length)]
  const group = groups.get(chosenKey)
  const pool = group
    ? excludeId
      ? group.albums.filter((album) => album.id !== excludeId)
      : group.albums
    : []
  const pick = pickRandomAlbum(pool.length > 0 ? pool : fallbackPool.length > 0 ? fallbackPool : available)
  return pick ?? pickRandomAlbum(available)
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

export function chooseDailyAlbum(pool: Album[], genres: string[], state: CollectionState): DailyPickResult {
  const filtered = filterAlbumsByGenres(pool, genres)
  if (filtered.length === 0) return { album: null, reason: 'no-match', filterEmpty: genres.length > 0 }
  const available = filtered.filter((album) => !inListened(state, album))
  if (available.length === 0) return { album: null, reason: 'all-listened', filterEmpty: genres.length > 0 }
  const previousId = getLastPickId(genres)
  const previousGenre = getLastGenre(genres)
  const pick = pickBalancedFromAvailable(available, genres, previousId ?? undefined, previousGenre)
  return { album: pick, reason: 'ok', filterEmpty: genres.length > 0 }
}

export function pickNextUnlistened(pool: Album[], genres: string[], state: CollectionState, excludeId?: string): Album | null {
  const available = filterAlbumsByGenres(pool, genres).filter(
    (album) => !inListened(state, album) && album.id !== excludeId,
  )
  if (available.length === 0) return null
  return pickBalancedFromAvailable(available, genres, excludeId, getLastGenre(genres))
}

