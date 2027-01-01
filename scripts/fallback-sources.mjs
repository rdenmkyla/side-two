import { isSpotifyQuotaError, lookupSpotifyAlbum, spotifyQuotaExhausted } from './spotify.mjs'

let spotifyQuotaWarned = false
const MB_API = 'https://musicbrainz.org/ws/2'
const MB_USER_AGENT = 'SideTwoCatalogUpdater/1.0 (https://github.com/rdenmkyla/side-two)'
const ITUNES_API = 'https://itunes.apple.com/search'
const MB_INTERVAL_MS = Number(process.env.MUSICBRAINZ_INTERVAL_MS ?? 1100)
const ITUNES_INTERVAL_MS = Number(process.env.ITUNES_INTERVAL_MS ?? 3200)

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

let mbNextSlot = 0
let itunesNextSlot = 0

async function throttle(kind) {
  const interval = kind === 'mb' ? MB_INTERVAL_MS : ITUNES_INTERVAL_MS
  const now = Date.now()
  const slot = kind === 'mb' ? mbNextSlot : itunesNextSlot
  const wait = Math.max(0, slot - now)
  const next = Math.max(now, slot) + interval
  if (kind === 'mb') mbNextSlot = next
  else itunesNextSlot = next
  if (wait > 0) await sleep(wait)
}

function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function artistMatches(left, right) {
  const a = normalizeText(left)
  const b = normalizeText(right)
  if (!a || !b) return false
  if (a === b) return true
  if (a.startsWith(`${b} `) || b.startsWith(`${a} `)) return true
  if (a.length >= 4 && b.includes(a)) return true
  if (b.length >= 4 && a.includes(b)) return true
  return false
}

function titleMatches(title, candidate) {
  const a = normalizeText(title)
  const b = normalizeText(candidate)
  if (!a || !b) return false
  return a === b || b.startsWith(`${a} `) || a.startsWith(`${b} `)
}

async function mbFetch(path) {
  let lastError = null
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (attempt > 0) await sleep(1200 * attempt)
    await throttle('mb')
    try {
      const response = await fetch(`${MB_API}${path}`, {
        headers: { 'User-Agent': MB_USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(15000),
      })
      if (response.status === 429 || response.status === 503) {
        lastError = new Error(`HTTP ${response.status}`)
        continue
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return await response.json()
    } catch (error) {
      lastError = error
    }
  }
  throw new Error(`MusicBrainz gagal: ${lastError?.message ?? 'unknown error'}`)
}

async function itunesFetch(params) {
  const url = `${ITUNES_API}?${new URLSearchParams(params).toString()}`
  let lastError = null
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (attempt > 0) await sleep(3500)
    await throttle('itunes')
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': MB_USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(15000),
      })
      if (!response.ok) {
        lastError = new Error(`HTTP ${response.status}`)
        continue
      }
      return await response.json()
    } catch (error) {
      lastError = error
    }
  }
  throw new Error(`iTunes gagal: ${lastError?.message ?? 'unknown error'}`)
}

async function coverArtUrl(releaseGroupId) {
  const url = `https://coverartarchive.org/release-group/${releaseGroupId}/front-500`
  try {
    const response = await fetch(url, {
      method: 'HEAD',
      redirect: 'manual',
      headers: { 'User-Agent': MB_USER_AGENT },
      signal: AbortSignal.timeout(10000),
    })
    if (response.status >= 200 && response.status < 400) return url
    return null
  } catch {
    return null
  }
}

function escapeQuery(value) {
  return String(value ?? '').replace(/\\/g, ' ').replace(/"/g, ' ').replace(/\s+/g, ' ').trim()
}

function mbArtistName(item) {
  const credits = Array.isArray(item?.['artist-credit']) ? item['artist-credit'] : []
  return credits
    .map((credit) => `${credit?.name ?? credit?.artist?.name ?? ''}${credit?.joinphrase ?? ''}`)
    .join('')
    .trim()
}

function pickMbReleaseGroup(items, title, artist) {
  const candidates = (Array.isArray(items) ? items : []).filter((item) => {
    if (!item?.id || typeof item.title !== 'string') return false
    const primary = typeof item['primary-type'] === 'string' ? item['primary-type'] : ''
    if (primary && primary !== 'Album' && primary !== 'EP') return false
    const secondary = Array.isArray(item['secondary-types']) ? item['secondary-types'].map(String) : []
    if (secondary.some((type) => /live|compilation|remix|demo|soundtrack/i.test(type))) return false
    if (!titleMatches(title, item.title)) return false
    const artistName = mbArtistName(item)
    return !artistName || artistMatches(artistName, artist)
  })
  if (candidates.length === 0) return null
  candidates.sort((left, right) => (Number(right.score) || 0) - (Number(left.score) || 0))
  return candidates[0]
}

async function lookupMusicBrainz(title, artist) {
  const titleQuery = escapeQuery(title)
  const artistQuery = escapeQuery(artist)
  if (!titleQuery || !artistQuery) return null
  const strictQuery = `releasegroup:"${titleQuery}" AND artist:"${artistQuery}"`
  let data = await mbFetch(`/release-group?query=${encodeURIComponent(strictQuery)}&fmt=json&limit=8`)
  let match = pickMbReleaseGroup(data?.['release-groups'], title, artist)
  if (!match) {
    const looseQuery = `releasegroup:"${titleQuery}"`
    data = await mbFetch(`/release-group?query=${encodeURIComponent(looseQuery)}&fmt=json&limit=10`)
    match = pickMbReleaseGroup(data?.['release-groups'], title, artist)
  }
  if (!match) return null
  const releaseDate = typeof match['first-release-date'] === 'string' ? match['first-release-date'] : ''
  const yearMatch = /^(\d{4})/.exec(releaseDate)
  const kind = match['primary-type'] === 'EP' ? 'ep' : 'album'
  return {
    id: `mb:${match.id}`,
    deezerId: null,
    source: 'musicbrainz',
    title: String(match.title).trim(),
    artist: mbArtistName(match) || artist,
    year: yearMatch ? yearMatch[1] : null,
    kind,
    coverUrl: await coverArtUrl(match.id),
    nbTracks: null,
    duration: null,
  }
}

function itunesArtistMatches(candidate, target) {
  const a = normalizeText(candidate)
  const b = normalizeText(target)
  if (!a || !b) return false
  if (a === b) return true
  if (a.startsWith(`${b} `) || b.startsWith(`${a} `)) return true
  if (a.length >= 4 && b.includes(a)) return true
  if (b.length >= 4 && a.includes(b)) return true
  return false
}

async function lookupItunes(title, artist) {
  const data = await itunesFetch({
    term: `${title} ${artist}`,
    entity: 'album',
    limit: '10',
    country: 'US',
  })
  const results = Array.isArray(data?.results) ? data.results : []
  const candidates = results.filter((item) => {
    if (!item || !item.collectionId || typeof item.collectionName !== 'string') return false
    if (item.wrapperType && item.wrapperType !== 'collection') return false
    if (!titleMatches(title, item.collectionName)) return false
    return itunesArtistMatches(item.artistName, artist)
  })
  if (candidates.length === 0) return null
  const match = candidates[0]
  const releaseDate = typeof match.releaseDate === 'string' ? match.releaseDate : ''
  const yearMatch = /^(\d{4})/.exec(releaseDate)
  const trackCount = Number(match.trackCount) > 0 ? Number(match.trackCount) : null
  const artwork =
    typeof match.artworkUrl100 === 'string'
      ? match.artworkUrl100.replace(/\/\d+x\d+bb\./, '/600x600bb.')
      : null
  const kind = /\bEP\b/i.test(title) || (trackCount !== null && trackCount <= 6) ? 'ep' : 'album'
  return {
    id: `itunes:${match.collectionId}`,
    deezerId: null,
    source: 'itunes',
    title: String(match.collectionName).trim(),
    artist: String(match.artistName ?? artist).trim(),
    year: yearMatch ? yearMatch[1] : null,
    kind,
    coverUrl: artwork,
    nbTracks: trackCount,
    duration: null,
  }
}

export async function lookupFallbackAlbum(title, artist) {
  const cleanTitle = String(title ?? '').trim()
  const cleanArtist = String(artist ?? '').trim()
  if (!cleanTitle || !cleanArtist) return null
  try {
    const mb = await lookupMusicBrainz(cleanTitle, cleanArtist)
    if (mb) return mb
  } catch (error) {
    console.warn(`Fallback MusicBrainz gagal (${cleanTitle}): ${error.message}`)
  }
  if (!spotifyQuotaExhausted()) {
    try {
      const spotify = await lookupSpotifyAlbum(cleanTitle, cleanArtist)
      if (spotify) return spotify
    } catch (error) {
      if (isSpotifyQuotaError(error)) {
        if (!spotifyQuotaWarned) {
          spotifyQuotaWarned = true
          console.warn(`Fallback Spotify dilewati: ${error.message}`)
        }
      } else {
        console.warn(`Fallback Spotify gagal (${cleanTitle}): ${error.message}`)
      }
    }
  }
  try {
    const itunes = await lookupItunes(cleanTitle, cleanArtist)
    if (itunes) return itunes
  } catch (error) {
    console.warn(`Fallback iTunes gagal (${cleanTitle}): ${error.message}`)
  }
  return null
}