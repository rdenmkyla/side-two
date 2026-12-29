const DEEZER_API = 'https://api.deezer.com'
const CACHE_TTL_MS = 10 * 60 * 1000
const MAX_ALBUMS_PER_ARTIST = 8
const ARTIST_SEARCH_LIMIT = 25

class ProxyError extends Error {
  status: number
  code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ProxyError'
    this.status = status
    this.code = code
  }
}

type CacheEntry = { expiresAt: number; payload: unknown }
const cache = new Map<string, CacheEntry>()

type RawArtist = { id?: number | string; name?: string; nb_fan?: number; fans?: number }
type RawAlbum = {
  id?: number
  title?: string
  record_type?: string
  genre_id?: number
  fans?: number
  artist?: RawArtist
}
type AlbumCandidate = { title: string; artist: string; genre: string | null }
type ArtistRef = { id: number; name: string }
type GenreDefinition = { label: string; artists: string[] }

const CURATED_GENRES: Record<string, GenreDefinition> = {
  pop: {
    label: 'Pop',
    artists: [
      'Taylor Swift',
      'Ariana Grande',
      'Dua Lipa',
      'Billie Eilish',
      'The Weeknd',
      'Bruno Mars',
      'Olivia Rodrigo',
      'Tulus',
    ],
  },
  rock: {
    label: 'Rock',
    artists: [
      'Queen',
      'Led Zeppelin',
      'Nirvana',
      'Foo Fighters',
      'Green Day',
      'Linkin Park',
      'Muse',
      'Red Hot Chili Peppers',
    ],
  },
  'hip hop': {
    label: 'Hip Hop',
    artists: [
      'Kendrick Lamar',
      'Drake',
      'J. Cole',
      'Kanye West',
      'Eminem',
      'Jay-Z',
      'Tyler, The Creator',
      'Travis Scott',
    ],
  },
  'r&b': {
    label: 'R&B',
    artists: ['Frank Ocean', 'SZA', 'Beyoncé', 'H.E.R.', 'Daniel Caesar', 'Usher', 'Alicia Keys', 'GIVĒON'],
  },
  alternative: {
    label: 'Alternative',
    artists: [
      'Radiohead',
      'Arctic Monkeys',
      'The Strokes',
      'Tame Impala',
      'The National',
      'Interpol',
      'Vampire Weekend',
      'Twenty One Pilots',
    ],
  },
  electro: {
    label: 'Electro',
    artists: [
      'Daft Punk',
      'Aphex Twin',
      'The Chemical Brothers',
      'Justice',
      'Bonobo',
      'Four Tet',
      'Massive Attack',
      'Disclosure',
    ],
  },
  folk: {
    label: 'Folk',
    artists: [
      'Bob Dylan',
      'Fleet Foxes',
      'Sufjan Stevens',
      'Simon & Garfunkel',
      'The Lumineers',
      'Mumford & Sons',
      'Nick Drake',
      'José González',
    ],
  },
  jazz: {
    label: 'Jazz',
    artists: [
      'Miles Davis',
      'John Coltrane',
      'Bill Evans',
      'Thelonious Monk',
      'Herbie Hancock',
      'Chet Baker',
      'Duke Ellington',
      'Nina Simone',
    ],
  },
  metal: {
    label: 'Metal',
    artists: [
      'Metallica',
      'Black Sabbath',
      'Iron Maiden',
      'Slipknot',
      'System of a Down',
      'Opeth',
      'Tool',
      'Megadeth',
    ],
  },
  'soul & funk': {
    label: 'Soul & Funk',
    artists: [
      'Stevie Wonder',
      'Aretha Franklin',
      'Marvin Gaye',
      'James Brown',
      'Otis Redding',
      'Al Green',
      'Bill Withers',
      'Erykah Badu',
    ],
  },
  reggae: {
    label: 'Reggae',
    artists: [
      'Bob Marley & The Wailers',
      'Peter Tosh',
      'Jimmy Cliff',
      'Toots & The Maytals',
      'Burning Spear',
      'UB40',
      'Steel Pulse',
      'Gregory Isaacs',
    ],
  },
  blues: {
    label: 'Blues',
    artists: [
      'B.B. King',
      'Muddy Waters',
      'Stevie Ray Vaughan',
      'Eric Clapton',
      'Buddy Guy',
      'Howlin Wolf',
      'John Lee Hooker',
      'Etta James',
    ],
  },
}

const GENRE_NAMES: Record<number, string> = {
  2: 'African',
  16: 'Asian',
  75: 'Brazilian',
  81: 'Indian',
  85: 'Alternative',
  95: 'Kids',
  98: 'Classical',
  106: 'Electro',
  113: 'Dance',
  116: 'Hip Hop',
  129: 'Jazz',
  132: 'Pop',
  144: 'Reggae',
  152: 'Rock',
  153: 'Blues',
  165: 'R&B',
  169: 'Soul & Funk',
  173: 'Soundtrack',
  197: 'Latin',
  464: 'Metal',
  466: 'Folk',
}

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

function failure(status: number, code: string, message: string): Response {
  return json({ error: code, message }, status)
}

function getParam(url: URL, name: string, maxLength = 100): string | null {
  const raw = url.searchParams.get(name)
  if (!raw) return null
  const value = raw.trim()
  if (!value || value.length > maxLength) return null
  return value
}

function parseLimit(url: URL, fallback: number, max: number): number {
  const raw = Number(url.searchParams.get('limit'))
  if (!Number.isFinite(raw) || raw < 1) return fallback
  return Math.min(Math.floor(raw), max)
}

function normalizeName(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^the /, '')
}

function toArtist(value: RawArtist | null | undefined): ArtistRef | null {
  if (!value) return null
  const id = Number(value.id)
  const name = typeof value.name === 'string' ? value.name.trim() : ''
  if (!Number.isFinite(id) || id <= 0 || !name) return null
  return { id, name }
}

function artistPopularity(value: RawArtist): number {
  return Math.max(Number(value.nb_fan) || 0, Number(value.fans) || 0)
}

function pickArtist(items: RawArtist[], target: string): ArtistRef | null {
  const key = normalizeName(target)
  const candidates = items.flatMap((raw, index) => {
    const artist = toArtist(raw)
    return artist ? [{ artist, fans: artistPopularity(raw), index }] : []
  })
  if (!key || candidates.length === 0) return null

  const exact = candidates.filter(({ artist }) => normalizeName(artist.name) === key)
  if (exact.length > 0) {
    exact.sort((left, right) => right.fans - left.fans || left.index - right.index)
    return exact[0].artist
  }

  const contained = candidates.find(({ artist }) => {
    const candidate = normalizeName(artist.name)
    return candidate.length >= 4 && (` ${candidate} `.includes(` ${key} `) || ` ${key} `.includes(` ${candidate} `))
  })
  return contained?.artist ?? candidates[0].artist
}

async function deezerGet<T>(path: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${DEEZER_API}${path}`, { signal: AbortSignal.timeout(8000) })
  } catch {
    throw new ProxyError(502, 'DEEZER_UNREACHABLE', 'Tidak dapat terhubung ke Deezer. Coba lagi.')
  }

  let data: unknown
  try {
    data = await response.json()
  } catch {
    throw new ProxyError(502, 'DEEZER_BAD_RESPONSE', 'Respons Deezer tidak valid.')
  }

  if (data && typeof data === 'object' && 'error' in data) {
    const error = (data as { error?: { code?: number; message?: string } }).error
    const code = Number(error?.code)
    if (code === 4) {
      throw new ProxyError(429, 'DEEZER_RATE_LIMIT', 'Batas permintaan Deezer tercapai. Coba lagi sebentar.')
    }
    if (code === 700 || code === 800) {
      throw new ProxyError(404, 'DEEZER_NOT_FOUND', 'Data tidak ditemukan di Deezer.')
    }
    throw new ProxyError(502, 'DEEZER_ERROR', 'Terjadi kesalahan pada Deezer.')
  }

  if (!response.ok) {
    throw new ProxyError(502, 'DEEZER_ERROR', 'Deezer mengembalikan kesalahan.')
  }

  return data as T
}

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const now = Date.now()
  const hit = cache.get(key)
  if (hit && hit.expiresAt > now) return hit.payload as T
  const payload = await load()
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, payload })
  return payload
}

async function findArtist(name: string): Promise<ArtistRef | null> {
  const query = name.trim().slice(0, 100)
  if (!query) return null
  return cached(`artist-search:${normalizeName(query)}`, async () => {
    const data = await deezerGet<{ data?: RawArtist[] }>(
      `/search/artist?q=${encodeURIComponent(query)}&limit=${ARTIST_SEARCH_LIMIT}`,
    )
    return pickArtist(data.data ?? [], query)
  })
}

const LIVE_TITLE_PATTERN =
  /(?:[[(][^)\]]*\blive\b[^)\]]*[)\]]|\bunplugged\b|\blivestream\b|\blive\s*stream\b|\blive\s*[-–—:/]\s*|\blive\s+(?:at|from|in|on|after|acoustic|session|sessions|performance|concert|show|broadcast|recording|recordings|album|versions?)\b|\b(?:live|alive)\s+(?:19|20)\d{2}\b|\b(?:in concert|en concert|en vivo|ao vivo|live album|live session|live sessions|live recording|live recordings|concert recording|tour edition|bbc sessions?|peel sessions?)\b|\blive[\s.!]*$)/i

const NON_STUDIO_TITLE_PATTERN =
  /\b(greatest hits|best of|the essential|essentials|anthology|retrospective|rarities|b-sides|definitive collection|ultimate collection|singles collection|hits collection|superhits|collections?|hits|singles|dj mix|remixes|original soundtrack|soundtrack|motion picture|tv series)\b/i

function isStudioAlbumTitle(title: string): boolean {
  const value = title.trim()
  if (!value) return false
  return !LIVE_TITLE_PATTERN.test(value) && !NON_STUDIO_TITLE_PATTERN.test(value)
}

function artistNameMatches(candidate: string, target: string): boolean {
  const targetKey = normalizeName(target)
  if (!targetKey) return false
  if (normalizeName(candidate) === targetKey) return true
  return candidate
    .split(/[,&/]|\bfeat\.?\b|\bfeaturing\b|\bwith\b|\bx\b/i)
    .some((part) => normalizeName(part) === targetKey)
}

async function searchAlbumsByArtist(artistName: string): Promise<AlbumCandidate[]> {
  const name = artistName.trim().slice(0, 100)
  if (!name) return []
  return cached(`album-search:${normalizeName(name)}`, async () => {
    const data = await deezerGet<{ data?: RawAlbum[] }>(
      `/search/album?q=${encodeURIComponent(name)}&limit=100`,
    )
    const seen = new Set<string>()
    const albums: AlbumCandidate[] = []
    for (const album of data.data ?? []) {
      if (album.record_type !== 'album') continue
      const title = typeof album.title === 'string' ? album.title.trim() : ''
      if (!title || !isStudioAlbumTitle(title)) continue
      const artist = typeof album.artist?.name === 'string' ? album.artist.name.trim() : ''
      if (!artist || !artistNameMatches(artist, name)) continue
      const dedupeKey = `${normalizeName(title)}|${normalizeName(artist)}`
      if (seen.has(dedupeKey)) continue
      seen.add(dedupeKey)
      albums.push({
        title,
        artist,
        genre: typeof album.genre_id === 'number' ? (GENRE_NAMES[album.genre_id] ?? null) : null,
      })
      if (albums.length >= MAX_ALBUMS_PER_ARTIST) break
    }
    return albums
  })
}

async function getArtistAlbums(artist: ArtistRef): Promise<AlbumCandidate[]> {
  return cached(`artist-albums:${artist.id}`, async () => {
    const data = await deezerGet<{ data?: RawAlbum[] }>(`/artist/${artist.id}/albums?limit=100`)
    return (data.data ?? [])
      .filter(
        (album) =>
          album.record_type === 'album' &&
          typeof album.title === 'string' &&
          album.title.trim().length > 0 &&
          isStudioAlbumTitle(album.title),
      )
      .sort((left, right) => (Number(right.fans) || 0) - (Number(left.fans) || 0))
      .slice(0, MAX_ALBUMS_PER_ARTIST)
      .map((album) => ({
        title: (album.title ?? '').trim(),
        artist: artist.name,
        genre: typeof album.genre_id === 'number' ? (GENRE_NAMES[album.genre_id] ?? null) : null,
      }))
  })
}

async function similarArtists(url: URL): Promise<unknown> {
  const artistName = getParam(url, 'artist')
  if (!artistName) throw new ProxyError(400, 'BAD_REQUEST', 'Parameter artist wajib diisi.')
  const limit = parseLimit(url, 12, 20)
  return cached(`similar:${normalizeName(artistName)}:${limit}`, async () => {
    const seed = await findArtist(artistName)
    if (!seed) {
      throw new ProxyError(404, 'ARTIST_NOT_FOUND', `Artis "${artistName}" tidak ditemukan di Deezer.`)
    }
    const data = await deezerGet<{ data?: RawArtist[] }>(`/artist/${seed.id}/related?limit=${limit}`)
    const artists = (data.data ?? [])
      .map(toArtist)
      .filter((item): item is ArtistRef => item !== null && item.id !== seed.id)
      .slice(0, limit)
      .map((item) => ({ id: String(item.id), name: item.name }))
    return { artists }
  })
}

async function resolveArtistFromParams(url: URL): Promise<ArtistRef | null> {
  const idParam = getParam(url, 'artistId', 20)
  const nameParam = getParam(url, 'artist')
  if (idParam && /^\d+$/.test(idParam)) {
    const id = Number(idParam)
    if (id > 0) {
      if (nameParam) return { id, name: nameParam }
      const data = await deezerGet<RawArtist>(`/artist/${id}`)
      return toArtist(data)
    }
  }
  if (nameParam) return findArtist(nameParam)
  return null
}

async function artistAlbumsAction(url: URL): Promise<unknown> {
  const artist = await resolveArtistFromParams(url)
  if (artist) {
    const albums = await getArtistAlbums(artist)
    if (albums.length > 0) return { albums }
  }
  const nameParam = getParam(url, 'artist')
  if (nameParam) {
    const fallback = await searchAlbumsByArtist(nameParam)
    if (fallback.length > 0) return { albums: fallback }
  }
  if (!artist) throw new ProxyError(404, 'ARTIST_NOT_FOUND', 'Artis tidak ditemukan di Deezer.')
  return { albums: [] }
}

async function genreAlbums(url: URL): Promise<unknown> {
  const rawGenre = getParam(url, 'genre', 60)
  if (!rawGenre) throw new ProxyError(400, 'BAD_REQUEST', 'Parameter genre wajib diisi.')
  const key = rawGenre.toLowerCase()
  const definition = CURATED_GENRES[key]
  if (!definition) throw new ProxyError(400, 'GENRE_UNKNOWN', 'Genre tidak dikenal.')

  return cached(`genre:${key}`, async () => {
    const perArtist: AlbumCandidate[][] = []
    let firstError: unknown = null

    // Dibatches agar jumlah permintaan ke Deezer tetap jauh di bawah batas kuota.
    for (let index = 0; index < definition.artists.length; index += 4) {
      const batch = definition.artists.slice(index, index + 4)
      const results = await Promise.allSettled(
        batch.map(async (name) => {
          const artist = await findArtist(name)
          if (!artist) return []
          return getArtistAlbums(artist)
        }),
      )
      for (const result of results) {
        if (result.status === 'fulfilled') {
          if (result.value.length > 0) {
            perArtist.push(result.value.map((album) => ({ ...album, genre: definition.label })))
          }
        } else if (!firstError) {
          firstError = result.reason
        }
      }
    }

    const albums: AlbumCandidate[] = []
    const seen = new Set<string>()
    const maxLength = perArtist.reduce((max, list) => Math.max(max, list.length), 0)
    for (let rank = 0; rank < maxLength; rank += 1) {
      for (const list of perArtist) {
        const album = list[rank]
        if (!album) continue
        const dedupeKey = `${normalizeName(album.title)}|${normalizeName(album.artist)}`
        if (seen.has(dedupeKey)) continue
        seen.add(dedupeKey)
        albums.push(album)
      }
    }

    if (albums.length === 0) {
      if (firstError instanceof ProxyError) throw firstError
      throw new ProxyError(404, 'DEEZER_NOT_FOUND', 'Tidak ada album untuk genre ini di Deezer.')
    }

    return { albums }
  })
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'GET') {
    return failure(405, 'METHOD_NOT_ALLOWED', 'Hanya permintaan GET yang didukung.')
  }

  const url = new URL(request.url)
  const action = url.searchParams.get('action') ?? ''

  try {
    switch (action) {
      case 'similar-artists':
        return json(await similarArtists(url))
      case 'artist-albums':
        return json(await artistAlbumsAction(url))
      case 'genre-albums':
        return json(await genreAlbums(url))
      default:
        return failure(400, 'BAD_REQUEST', 'Aksi tidak dikenal.')
    }
  } catch (error) {
    if (error instanceof ProxyError) return failure(error.status, error.code, error.message)
    return failure(500, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server.')
  }
}