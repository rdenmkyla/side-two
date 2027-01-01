import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TOKEN_URL = 'https://accounts.spotify.com/api/token'
const API_URL = 'https://api.spotify.com/v1'
const REQUEST_INTERVAL_MS = Number(process.env.SPOTIFY_INTERVAL_MS ?? 260)

function loadDotEnv() {
  const envPath = path.join(ROOT, '.env')
  if (!existsSync(envPath)) return
  try {
    const text = readFileSync(envPath, 'utf8')
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const match = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(trimmed)
      if (!match) continue
      const key = match[1]
      if (process.env[key] !== undefined) continue
      let value = match[2].trim()
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1)
      }
      process.env[key] = value
    }
  } catch {
    // ignore .env read errors
  }
}

loadDotEnv()

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export function spotifyConfigured() {
  return Boolean(process.env.SPOTIFY_CLIENT_ID?.trim() && process.env.SPOTIFY_CLIENT_SECRET?.trim())
}

let tokenCache = { value: '', expiresAt: 0 }
let nextSlot = 0
let quotaBlockedUntil = 0

export class SpotifyQuotaError extends Error {
  constructor(retryAt) {
    const minutes = Math.max(1, Math.ceil((retryAt - Date.now()) / 60000))
    super(`Spotify kuota habis; coba lagi sekitar ${minutes} menit lagi`)
    this.name = 'SpotifyQuotaError'
    this.code = 'SPOTIFY_QUOTA'
    this.retryAt = retryAt
  }
}

export function isSpotifyQuotaError(error) {
  return error?.code === 'SPOTIFY_QUOTA'
}

export function spotifyQuotaExhausted() {
  return Date.now() < quotaBlockedUntil
}

export function spotifyQuotaResetAt() {
  return quotaBlockedUntil
}

async function getToken(force = false) {
  const clientId = process.env.SPOTIFY_CLIENT_ID?.trim()
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET?.trim()
  if (!clientId || !clientSecret) throw new Error('Spotify belum dikonfigurasi')
  if (!force && tokenCache.value && Date.now() < tokenCache.expiresAt - 60_000) return tokenCache.value
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64')
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new Error(`Spotify token gagal (HTTP ${response.status})`)
  const data = await response.json()
  if (!data?.access_token) throw new Error('Spotify token tidak valid')
  tokenCache = {
    value: String(data.access_token),
    expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
  }
  return tokenCache.value
}

async function throttle() {
  const now = Date.now()
  const wait = Math.max(0, nextSlot - now)
  nextSlot = Math.max(now, nextSlot) + REQUEST_INTERVAL_MS
  if (wait > 0) await sleep(wait)
}

async function spotifyFetch(pathname, params) {
  const query = new URLSearchParams(params).toString()
  const url = `${API_URL}${pathname}?${query}`
  if (spotifyQuotaExhausted()) throw new SpotifyQuotaError(quotaBlockedUntil)
  let lastError = null
  for (let attempt = 0; attempt < 5; attempt += 1) {
    await throttle()
    let token
    try {
      token = await getToken()
    } catch (error) {
      throw error
    }
    try {
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(15000),
      })
      if (response.status === 401 && attempt < 2) {
        await getToken(true)
        continue
      }
      if (response.status === 429) {
        const retryAfter = Number(response.headers.get('retry-after'))
        try {
          await response.body?.cancel()
        } catch {
          // ignore body cancel errors
        }
        if (Number.isFinite(retryAfter) && retryAfter > 300) {
          quotaBlockedUntil = Date.now() + retryAfter * 1000
          throw new SpotifyQuotaError(quotaBlockedUntil)
        }
        const waitMs = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 + 500 : 3000
        nextSlot = Math.max(nextSlot, Date.now() + waitMs)
        lastError = new Error('HTTP 429 rate limit')
        continue
      }
      if (!response.ok) {
        lastError = new Error(`HTTP ${response.status}`)
        if (response.status >= 500) continue
        throw lastError
      }
      return await response.json()
    } catch (error) {
      if (isSpotifyQuotaError(error)) throw error
      if (error && /HTTP 4\d\d/.test(String(error.message)) && !/429/.test(String(error.message))) throw error
      lastError = error
      await sleep(Math.min(1000 * 2 ** attempt, 8000))
    }
  }
  throw new Error(`Spotify gagal: ${lastError?.message ?? 'unknown error'}`)
}

export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function artistTokenKey(value) {
  const tokens = normalizeText(value).split(' ').filter(Boolean)
  if (tokens.length < 2) return ''
  return [...tokens].sort().join(' ')
}

export function artistMatches(left, right) {
  const a = normalizeText(left)
  const b = normalizeText(right)
  if (!a || !b) return false
  if (a === b) return true
  if (a.startsWith(`${b} `) || b.startsWith(`${a} `)) return true
  if (a.length >= 4 && b.includes(a)) return true
  if (b.length >= 4 && a.includes(b)) return true
  const aKey = artistTokenKey(a)
  const bKey = artistTokenKey(b)
  if (aKey && aKey === bKey) return true
  const splitArtists = (value) =>
    String(value ?? '')
      .split(/\s*(?:,|&|\+|\/|\bfeat\.?\b|\bft\.?\b|\band\b)\s*/i)
      .map((part) => normalizeText(part))
      .filter(Boolean)
  const leftParts = splitArtists(left)
  const rightParts = splitArtists(right)
  if (leftParts.length > 1 || rightParts.length > 1) {
    if (leftParts.some((part) => rightParts.some((other) => part === other))) return true
    if (leftParts.length > 1 && rightParts.length > 1) {
      const rightSet = new Set(rightParts)
      if (leftParts.every((part) => rightSet.has(part))) return true
    }
  }
  return false
}

function looseTitle(value) {
  return normalizeText(value)
    .replace(/\b(remaster(ed)?|deluxe|anniversary|expanded|edition|special|bonus|reissue|remixes?|version|mono|stereo)\b/g, ' ')
    .replace(/\b(19|20)\d{2}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function titleMatches(title, candidate) {
  const a = normalizeText(title)
  const b = normalizeText(candidate)
  if (!a || !b) {
    const rawA = String(title ?? '').trim().toLowerCase()
    const rawB = String(candidate ?? '').trim().toLowerCase()
    return Boolean(rawA) && rawA === rawB
  }
  if (a === b) return true
  return looseTitle(title) === looseTitle(candidate)
}

function escapeQuery(value) {
  return String(value ?? '').replace(/\\/g, ' ').replace(/"/g, ' ').replace(/\s+/g, ' ').trim()
}

function mapSpotifyAlbum(item) {
  if (!item || typeof item.id !== 'string' || typeof item.name !== 'string') return null
  const images = Array.isArray(item.images) ? item.images : []
  const image = images
    .filter((img) => img && typeof img.url === 'string')
    .sort((left, right) => (Number(right.width) || 0) - (Number(left.width) || 0))[0]?.url
  const artist = Array.isArray(item.artists)
    ? item.artists
        .map((entry) => (typeof entry?.name === 'string' ? entry.name.trim() : ''))
        .filter(Boolean)
        .join(', ')
    : ''
  if (!artist) return null
  const releaseDate = typeof item.release_date === 'string' ? item.release_date : ''
  const yearMatch = /^(\d{4})/.exec(releaseDate)
  const totalTracks = Number(item.total_tracks) > 0 ? Number(item.total_tracks) : null
  const albumType = typeof item.album_type === 'string' ? item.album_type : 'album'
  return {
    id: `spotify:${item.id}`,
    deezerId: null,
    spotifyId: item.id,
    spotifyUrl: item.external_urls?.spotify || `https://open.spotify.com/album/${item.id}`,
    source: 'spotify',
    title: item.name.trim(),
    artist,
    year: yearMatch ? yearMatch[1] : null,
    kind: albumType === 'single' && (totalTracks ?? 0) <= 6 ? 'ep' : 'album',
    albumType,
    coverUrl: image ?? null,
    nbTracks: totalTracks,
    duration: null,
  }
}

function scoreCandidate(item, title, artist) {
  const normTitle = normalizeText(title)
  const normArtist = normalizeText(artist)
  let score = 0
  if (normalizeText(item.title) === normTitle) score += 4
  else if (titleMatches(title, item.title)) score += 2
  if (normalizeText(item.artist) === normArtist) score += 3
  else if (artistMatches(item.artist, artist)) score += 1
  if (item.albumType === 'album') score += 1
  if (item.albumType === 'compilation') score -= 1
  return score
}

export async function getSpotifyAlbums(ids) {
  if (!spotifyConfigured()) return []
  const cleanIds = [...new Set((Array.isArray(ids) ? ids : []).map((id) => String(id ?? '').trim()).filter(Boolean))]
  const results = []
  for (let index = 0; index < cleanIds.length; index += 20) {
    const chunk = cleanIds.slice(index, index + 20)
    const data = await spotifyFetch('/albums', { ids: chunk.join(',') })
    const albums = Array.isArray(data?.albums) ? data.albums : []
    for (const item of albums) {
      const mapped = item ? mapSpotifyAlbum(item) : null
      if (!mapped) continue
      const tracks = Array.isArray(item.tracks?.items) ? item.tracks.items : []
      const durationMs = tracks.reduce((sum, track) => sum + (Number(track?.duration_ms) || 0), 0)
      mapped.duration = durationMs > 0 ? Math.round(durationMs / 1000) : null
      if (Number(item.total_tracks) > 0) mapped.nbTracks = Number(item.total_tracks)
      results.push(mapped)
    }
  }
  return results
}

export async function lookupSpotifyAlbum(title, artist) {
  if (!spotifyConfigured()) return null
  const cleanTitle = String(title ?? '').trim()
  const cleanArtist = String(artist ?? '').trim()
  if (!cleanTitle || !cleanArtist) return null
  const data = await spotifyFetch('/search', {
    q: `${cleanTitle} ${cleanArtist}`,
    type: 'album',
    limit: '10',
    market: 'US',
  })
  const items = Array.isArray(data?.albums?.items) ? data.albums.items : []
  const candidates = items
    .map(mapSpotifyAlbum)
    .filter((album) => album && titleMatches(cleanTitle, album.title) && artistMatches(album.artist, cleanArtist))
  if (candidates.length === 0) return null
  candidates.sort((left, right) => scoreCandidate(right, cleanTitle, cleanArtist) - scoreCandidate(left, cleanTitle, cleanArtist))
  return candidates[0]
}

export async function searchSpotifyAlbumsByArtist(artistName, options = {}) {
  if (!spotifyConfigured()) return []
  const cleanArtist = String(artistName ?? '').trim()
  if (!cleanArtist) return []
  const limit = Math.min(Math.max(Number(options.limit) || 10, 1), 10)
  const offset = Math.max(Number(options.offset) || 0, 0)
  const data = await spotifyFetch('/search', {
    q: cleanArtist,
    type: 'album',
    limit: String(limit),
    offset: String(offset),
    market: 'US',
  })
  const items = Array.isArray(data?.albums?.items) ? data.albums.items : []
  return items.map(mapSpotifyAlbum).filter((album) => album && artistMatches(album.artist, cleanArtist))
}

export async function searchAllSpotifyAlbumsByArtist(artistName, options = {}) {
  if (!spotifyConfigured()) return []
  const maxPages = Math.max(Number(options.maxPages) || 5, 1)
  const results = []
  const seen = new Set()
  for (let page = 0; page < maxPages; page += 1) {
    const batch = await searchSpotifyAlbumsByArtist(artistName, { limit: 10, offset: page * 10 })
    for (const album of batch) {
      if (!album || seen.has(album.spotifyId)) continue
      seen.add(album.spotifyId)
      results.push(album)
    }
    if (batch.length < 10) break
  }
  return results
}