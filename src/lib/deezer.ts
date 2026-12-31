import { albumKey, assessYear, normalizeText, spotifySearchUrl, type Album } from './albums'

type RawCandidate = {
  id?: string | number
  title?: string
  artist?: string
  genre?: string | null
  kind?: 'album' | 'ep'
  coverUrl?: string | null
  year?: string | null
  releaseDate?: string | null
}

const GENRE_MAP: Record<string, string[]> = {
  Pop: ['Pop'],
  'Rap/Hip Hop': ['Hip Hop'],
  Rock: ['Rock'],
  Dance: ['Dance'],
  'R&B': ['R&B'],
  Alternative: ['Alternative'],
  Electro: ['Electro'],
  Folk: ['Folk'],
  Reggae: ['Reggae'],
  Jazz: ['Jazz'],
  Classical: ['Classical'],
  'Films/Games': ['Soundtrack'],
  Metal: ['Metal'],
  'Soul & Funk': ['Soul', 'Funk'],
  'African Music': ['African'],
  'Asian Music': ['Asian'],
  Blues: ['Blues'],
  'Brazilian Music': ['Brazilian'],
  'Indian Music': ['Indian'],
  Kids: ['Kids'],
  'Latin Music': ['Latin'],
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

async function proxyGet<T>(action: string, params: Record<string, string>): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api/deezer?${new URLSearchParams({ action, ...params }).toString()}`)
  } catch {
    throw new Error('You are offline. Connect to the internet and try again.')
  }
  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new Error('Invalid response from Deezer.')
  }
  if (!response.ok) {
    const code = isRecord(body) && typeof body.error === 'string' ? body.error : ''
    if (code === 'DEEZER_RATE_LIMIT') {
      throw new Error('Deezer rate limit reached. Please try again in a moment.')
    }
    if (code === 'DEEZER_UNREACHABLE' || code === 'OFFLINE') {
      throw new Error('Could not reach Deezer. Check your connection and try again.')
    }
    if (code === 'DEEZER_NOT_FOUND' || code === 'ARTIST_NOT_FOUND' || code === 'ALBUM_NOT_FOUND') {
      throw new Error('Nothing found on Deezer.')
    }
    throw new Error('Deezer is unavailable right now. Please try again.')
  }
  if (!isRecord(body)) throw new Error('Invalid response from Deezer.')
  return body as T
}

function genreLabels(rawGenre: string | null | undefined): string[] {
  if (!rawGenre) return []
  return GENRE_MAP[rawGenre] ?? [rawGenre]
}

function mapCandidate(raw: RawCandidate): Album | null {
  if (!raw || raw.id === undefined || raw.id === null) return null
  const title = typeof raw.title === 'string' ? raw.title.trim() : ''
  const artist = typeof raw.artist === 'string' ? raw.artist.trim() : ''
  const id = String(raw.id).trim()
  if (!id || !title || !artist) return null
  const releaseYear = raw.releaseDate ? raw.releaseDate.slice(0, 4) : null
  const yearRaw = raw.year || releaseYear
  const yearInfo = assessYear(title, yearRaw, 'deezer')
  const genres = genreLabels(raw.genre)
  return {
    id: id.startsWith('dz:') ? id : `dz:${id}`,
    deezerId: id.startsWith('dz:') ? id.slice(3) : id,
    title,
    artist,
    year: yearInfo.year,
    kind: raw.kind === 'ep' ? 'ep' : 'album',
    coverUrl: typeof raw.coverUrl === 'string' && raw.coverUrl ? raw.coverUrl : null,
    genres,
    nbTracks: null,
    duration: null,
    spotifyUrl: spotifySearchUrl(title, artist),
    yearSource: 'deezer',
    yearUncertain: yearInfo.yearUncertain,
  }
}

export async function searchAlbums(query: string): Promise<Album[]> {
  const clean = query.trim().slice(0, 100)
  if (!clean) return []
  const data = await proxyGet<{ albums?: RawCandidate[] }>('search-albums', { q: clean, limit: '20' })
  const seenId = new Set<string>()
  const seenKey = new Set<string>()
  const result: Album[] = []
  for (const raw of data.albums ?? []) {
    const album = mapCandidate(raw)
    if (!album) continue
    const key = albumKey(album.title, album.artist)
    if (seenId.has(album.id) || seenKey.has(key)) continue
    seenId.add(album.id)
    seenKey.add(key)
    result.push(album)
  }
  return result
}

type SimilarArtist = { id: string; name: string }

function isSameGenre(album: Album, sourceGenres: string[]): boolean {
  if (sourceGenres.length === 0 || album.genres.length === 0) return false
  const source = sourceGenres.map((genre) => normalizeText(genre))
  return album.genres.some((genre) => {
    const value = normalizeText(genre)
    return value.length > 0 && source.some((item) => item === value || item.includes(value) || value.includes(item))
  })
}

export async function fetchSimilarAlbums(
  source: Album,
  isListened: (album: Album) => boolean,
): Promise<Album[]> {
  const data = await proxyGet<{ artists?: SimilarArtist[] }>('similar-artists', {
    artist: source.artist.slice(0, 100),
    limit: '6',
  })
  const artists = (data.artists ?? []).filter((artist) => artist && artist.id && artist.name).slice(0, 5)
  if (artists.length === 0) return []

  const collected: Album[] = []
  let completed = 0
  let lastError: unknown = null
  for (const artist of artists) {
    try {
      const albumsData = await proxyGet<{ albums?: RawCandidate[] }>('artist-albums', {
        artistId: String(artist.id),
        artist: artist.name,
      })
      completed += 1
      for (const raw of albumsData.albums ?? []) {
        const album = mapCandidate(raw)
        if (album) collected.push(album)
      }
    } catch (error) {
      lastError = error
    }
    await sleep(140)
  }
  if (completed === 0 && lastError) throw lastError

  const seenId = new Set<string>()
  const seenKey = new Set<string>()
  const filtered: Album[] = []
  for (const album of collected) {
    if (album.id === source.id || albumKey(album.title, album.artist) === albumKey(source.title, source.artist)) continue
    if (isListened(album)) continue
    const key = albumKey(album.title, album.artist)
    if (seenId.has(album.id) || seenKey.has(key)) continue
    seenId.add(album.id)
    seenKey.add(key)
    filtered.push(album)
  }

  const sameGenre: Album[] = []
  const others: Album[] = []
  for (const album of filtered) {
    if (isSameGenre(album, source.genres)) sameGenre.push(album)
    else others.push(album)
  }
  return [...sameGenre, ...others].slice(0, 6)
}