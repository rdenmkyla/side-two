import { albumKey, assessYear, spotifySearchUrl, type Album } from './albums'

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

