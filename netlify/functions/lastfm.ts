const LASTFM_URL = 'https://ws.audioscrobbler.com/2.0/'
const CACHE_TTL_MS = 10 * 60 * 1000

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

type RawSimilarArtist = { name?: string; match?: string }
type RawTag = { name?: string; count?: string | number }
type RawAlbum = {
  name?: string
  artist?: { name?: string } | string
}
type RawContainer = Record<string, unknown>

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

function asArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[]
  if (value && typeof value === 'object') return [value as T]
  return []
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

async function callLastFm(method: string, params: Record<string, string>): Promise<Record<string, unknown>> {
  const apiKey = process.env.LASTFM_API_KEY
  if (!apiKey) {
    throw new ProxyError(
      500,
      'LASTFM_NOT_CONFIGURED',
      'LASTFM_API_KEY belum diatur. Tambahkan ke file .env (lokal) atau environment variables Netlify.',
    )
  }

  const url = new URL(LASTFM_URL)
  url.searchParams.set('method', method)
  url.searchParams.set('api_key', apiKey)
  url.searchParams.set('format', 'json')
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)

  let response: Response
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(8000) })
  } catch {
    throw new ProxyError(502, 'LASTFM_UNREACHABLE', 'Tidak dapat terhubung ke Last.fm. Coba lagi.')
  }

  let data: Record<string, unknown>
  try {
    data = (await response.json()) as Record<string, unknown>
  } catch {
    throw new ProxyError(502, 'LASTFM_BAD_RESPONSE', 'Respons Last.fm tidak valid.')
  }

  if (data.error !== undefined) {
    const code = Number(data.error)
    const message = text(data.message)
    if (code === 6 || code === 7) throw new ProxyError(404, 'LASTFM_NOT_FOUND', 'Data tidak ditemukan di Last.fm.')
    if (code === 10) throw new ProxyError(500, 'LASTFM_INVALID_KEY', 'API key Last.fm tidak valid.')
    if (code === 29) throw new ProxyError(429, 'LASTFM_RATE_LIMIT', 'Batas permintaan Last.fm tercapai. Coba lagi sebentar.')
    throw new ProxyError(502, 'LASTFM_ERROR', message || 'Terjadi kesalahan pada Last.fm.')
  }

  if (!response.ok) {
    throw new ProxyError(502, 'LASTFM_ERROR', 'Last.fm mengembalikan kesalahan.')
  }

  return data
}

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const now = Date.now()
  const hit = cache.get(key)
  if (hit && hit.expiresAt > now) return hit.payload as T
  const payload = await load()
  cache.set(key, { expiresAt: now + CACHE_TTL_MS, payload })
  return payload
}

function artistNameOf(album: RawAlbum, fallback: string): string {
  if (typeof album.artist === 'string') return text(album.artist)
  return text(album.artist?.name) || fallback
}

function extractAlbums(container: unknown, fallbackArtist: string): { title: string; artist: string }[] {
  const record = (container ?? {}) as RawContainer
  return asArray<RawAlbum>(record.album)
    .map((album) => ({
      title: text(album.name),
      artist: artistNameOf(album, fallbackArtist),
    }))
    .filter((album) => album.title.length > 0 && album.artist.length > 0)
}

async function getSimilarArtists(url: URL): Promise<unknown> {
  const artist = getParam(url, 'artist')
  if (!artist) throw new ProxyError(400, 'BAD_REQUEST', 'Parameter artist wajib diisi.')
  const limit = parseLimit(url, 12, 20)
  return cached(`similar:${artist.toLowerCase()}:${limit}`, async () => {
    const data = await callLastFm('artist.getSimilar', { artist, limit: String(limit), autocorrect: '1' })
    const container = (data.similarartists ?? {}) as RawContainer
    const artists = asArray<RawSimilarArtist>(container.artist)
      .map((item) => ({ name: text(item.name), match: Number.parseFloat(text(item.match)) || 0 }))
      .filter((item) => item.name.length > 0)
    return { artists }
  })
}

async function getArtistAlbums(url: URL): Promise<unknown> {
  const artist = getParam(url, 'artist')
  if (!artist) throw new ProxyError(400, 'BAD_REQUEST', 'Parameter artist wajib diisi.')
  const limit = parseLimit(url, 8, 20)
  return cached(`artist-albums:${artist.toLowerCase()}:${limit}`, async () => {
    const data = await callLastFm('artist.getTopAlbums', { artist, limit: String(limit), autocorrect: '1' })
    return { albums: extractAlbums(data.topalbums, artist) }
  })
}

async function getArtistTags(url: URL): Promise<unknown> {
  const artist = getParam(url, 'artist')
  if (!artist) throw new ProxyError(400, 'BAD_REQUEST', 'Parameter artist wajib diisi.')
  const limit = parseLimit(url, 3, 10)
  return cached(`artist-tags:${artist.toLowerCase()}:${limit}`, async () => {
    const data = await callLastFm('artist.getTopTags', { artist, autocorrect: '1' })
    const container = (data.toptags ?? {}) as RawContainer
    const tags = asArray<RawTag>(container.tag)
      .map((item) => ({ name: text(item.name), count: Number(item.count) || 0 }))
      .filter((item) => item.name.length > 0)
      .slice(0, limit)
    return { tags }
  })
}

async function getTagAlbums(url: URL): Promise<unknown> {
  const tag = getParam(url, 'tag')
  if (!tag) throw new ProxyError(400, 'BAD_REQUEST', 'Parameter tag wajib diisi.')
  const limit = parseLimit(url, 40, 100)
  return cached(`tag-albums:${tag.toLowerCase()}:${limit}`, async () => {
    const data = await callLastFm('tag.getTopAlbums', { tag, limit: String(limit) })
    return { albums: extractAlbums(data.albums, '') }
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
        return json(await getSimilarArtists(url))
      case 'artist-albums':
        return json(await getArtistAlbums(url))
      case 'artist-tags':
        return json(await getArtistTags(url))
      case 'tag-albums':
        return json(await getTagAlbums(url))
      default:
        return failure(400, 'BAD_REQUEST', 'Aksi tidak dikenal.')
    }
  } catch (error) {
    if (error instanceof ProxyError) return failure(error.status, error.code, error.message)
    return failure(500, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server.')
  }
}
