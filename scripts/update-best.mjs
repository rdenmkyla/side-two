import { readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { lookupFallbackAlbum } from './fallback-sources.mjs'

const API = 'https://api.deezer.com'
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CATALOG_PATH = path.join(ROOT, 'public', 'catalog.json')
const SOURCE_PATH = path.join(ROOT, 'scripts', 'best-source.json')
const BEST_PATH = path.join(ROOT, 'public', 'best.json')
const REQUEST_INTERVAL_MS = Number(process.env.DEEZER_INTERVAL_MS ?? 115)
const MAX_RETRIES = 4
const CONCURRENCY = 4
const SOURCE_LABEL = 'Rolling Stone 500 Greatest Albums of All Time (2020)'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const stats = { requests: 0, failures: 0, notFound: 0 }
let nextSlot = 0
async function throttle() {
  const now = Date.now()
  const wait = Math.max(0, nextSlot - now)
  nextSlot = Math.max(now, nextSlot) + REQUEST_INTERVAL_MS
  if (wait > 0) await sleep(wait)
}

async function deezerGet(endpoint) {
  let lastError = null
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    if (attempt > 0) await sleep(Math.min(800 * 2 ** (attempt - 1), 8000) + Math.random() * 250)
    await throttle()
    try {
      const response = await fetch(`${API}${endpoint}`, {
        headers: { 'user-agent': 'SideTwoBestUpdater/1.0' },
        signal: AbortSignal.timeout(15000),
      })
      const text = await response.text()
      let data
      try {
        data = JSON.parse(text)
      } catch {
        throw new Error(`Respons bukan JSON (HTTP ${response.status})`)
      }
      if (data && typeof data === 'object' && data.error) {
        const code = Number(data.error.code)
        if (code === 4 || response.status === 429 || response.status === 403) {
          lastError = new Error(`Batas permintaan Deezer: ${data.error.message}`)
          continue
        }
        if (code === 700 || code === 800 || response.status === 404) {
          stats.notFound += 1
          const err = new Error(`Tidak ditemukan: ${endpoint}`)
          err.notFound = true
          throw err
        }
        throw new Error(`Deezer error ${code}: ${data.error.message}`)
      }
      if (!response.ok) {
        if (response.status === 429 || response.status >= 500) {
          lastError = new Error(`HTTP ${response.status}`)
          continue
        }
        throw new Error(`HTTP ${response.status}`)
      }
      stats.requests += 1
      return data
    } catch (error) {
      if (error && error.notFound) throw error
      lastError = error
    }
  }
  stats.failures += 1
  throw new Error(`Gagal mengambil ${endpoint}: ${lastError?.message ?? 'unknown'}`)
}

async function deezerGetOptional(endpoint) {
  try {
    return await deezerGet(endpoint)
  } catch (error) {
    if (error && error.notFound) return null
    console.warn(`Lewati ${endpoint}: ${error.message}`)
    return null
  }
}

async function mapLimit(items, limit, worker) {
  const results = new Array(items.length)
  let cursor = 0
  const run = async () => {
    while (true) {
      const index = cursor
      cursor += 1
      if (index >= items.length) return
      results[index] = await worker(items[index], index)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run))
  return results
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

const GENRE_RULES = [
  [/soul|motown/i, ['Soul']],
  [/gospel/i, ['Gospel']],
  [/r&b|rhythm & blues/i, ['R&B']],
  [/hip[- ]?hop|rap\b/i, ['Hip Hop']],
  [/punk/i, ['Punk']],
  [/emo/i, ['Emo']],
  [/indie/i, ['Indie']],
  [/alternative/i, ['Alternative']],
  [/hard rock|rock n|rock 'n|rock & roll|rock and roll|classic rock|arena rock/i, ['Rock']],
  [/rock/i, ['Rock']],
  [/country/i, ['Country']],
  [/folk/i, ['Folk']],
  [/blues/i, ['Blues']],
  [/funk/i, ['Funk']],
  [/disco/i, ['Disco']],
  [/metal/i, ['Metal']],
  [/jazz|big band|swing/i, ['Jazz']],
  [/electronic|dance|house|techno|synth|ambient|electro/i, ['Electro', 'Dance']],
  [/latin|salsa|bossa|mambo/i, ['Latin']],
  [/reggae|dancehall|ska/i, ['Reggae']],
  [/afro/i, ['Afrobeats', 'African']],
  [/classical|opera|baroque|symphon/i, ['Classical']],
  [/soundtrack|score/i, ['Soundtrack']],
  [/pop/i, ['Pop']],
]

const DEEZER_GENRE_MAP = {
  'Pop': ['Pop'],
  'Rap/Hip Hop': ['Hip Hop'],
  'Rock': ['Rock'],
  'Dance': ['Dance'],
  'R&B': ['R&B'],
  'Alternative': ['Alternative'],
  'Electro': ['Electro'],
  'Folk': ['Folk'],
  'Reggae': ['Reggae'],
  'Jazz': ['Jazz'],
  'Classical': ['Classical'],
  'Films/Games': ['Soundtrack'],
  'Metal': ['Metal'],
  'Soul & Funk': ['Soul', 'Funk'],
  'African Music': ['African', 'Afrobeats'],
  'Asian Music': ['Asian'],
  'Blues': ['Blues'],
  'Brazilian Music': ['Brazilian'],
  'Indian Music': ['Indian'],
  'Kids': ['Kids'],
  'Latin Music': ['Latin'],
}

function mapSourceGenres(raw) {
  const result = []
  for (const part of String(raw ?? '').split('/')) {
    const clean = part.trim()
    if (!clean) continue
    for (const [pattern, mapped] of GENRE_RULES) {
      if (pattern.test(clean)) {
        for (const genre of mapped) if (!result.includes(genre)) result.push(genre)
        break
      }
    }
  }
  return result.slice(0, 3)
}

function mapDeezerGenres(genres) {
  const result = []
  for (const name of genres ?? []) {
    for (const mapped of DEEZER_GENRE_MAP[name] ?? []) {
      if (!result.includes(mapped)) result.push(mapped)
    }
  }
  return result
}

async function main() {
  const startedAt = Date.now()
  const catalog = JSON.parse(await readFile(CATALOG_PATH, 'utf8'))
  const source = JSON.parse(await readFile(SOURCE_PATH, 'utf8'))
  const validGenres = new Set(catalog.genres)
  let cachedByRank = new Map()
  let previousComparable = null
  try {
    const previous = JSON.parse(await readFile(BEST_PATH, 'utf8'))
    if (Array.isArray(previous.albums)) {
      cachedByRank = new Map(previous.albums.map((album) => [album.rank, album]))
      previousComparable = JSON.stringify(previous.albums)
    }
  } catch {
    cachedByRank = new Map()
  }

  if (!Array.isArray(source) || source.length !== 500) {
    throw new Error(`best-source.json harus berisi 500 album (dapat ${source?.length})`)
  }

  const byKey = new Map()
  const byTitle = new Map()
  for (const entry of catalog.albums) {
    const titleKey = normalizeText(entry.title)
    const key = `${titleKey}|${normalizeText(entry.artist)}`
    if (!byKey.has(key)) byKey.set(key, entry)
    if (!byTitle.has(titleKey)) byTitle.set(titleKey, [])
    byTitle.get(titleKey).push(entry)
  }

  function findCatalogAlbum(item) {
    const titleKey = normalizeText(item.title)
    const exact = byKey.get(`${titleKey}|${normalizeText(item.artist)}`)
    if (exact) return exact
    const candidates = byTitle.get(titleKey) ?? []
    return candidates.find((entry) => artistMatches(entry.artist, item.artist)) ?? null
  }

  let fromCatalog = 0
  let fromCache = 0
  let fromDeezer = 0
  let fromOtherSources = 0
  let fallback = 0

  const results = await mapLimit(source, CONCURRENCY, async (item) => {
    const spotifyUrl = item.spotifyId ? `https://open.spotify.com/album/${item.spotifyId}` : null
    const catalogEntry = findCatalogAlbum(item)
    if (catalogEntry) {
      fromCatalog += 1
      const genres = catalogEntry.genres.map((genre) => (genre === 'Soul & Funk' ? 'Soul' : genre)).filter((genre) => validGenres.has(genre))
      return {
        rank: item.rank,
        id: catalogEntry.id,
        deezerId: catalogEntry.deezerId ?? null,
        title: catalogEntry.title,
        artist: catalogEntry.artist,
        year: item.year ?? catalogEntry.year ?? null,
        kind: catalogEntry.kind,
        coverUrl: catalogEntry.coverUrl ?? null,
        genres,
        nbTracks: catalogEntry.nbTracks ?? null,
        duration: catalogEntry.duration ?? null,
        spotifyUrl: spotifyUrl ?? catalogEntry.spotifyUrl ?? null,
      }
    }

    const cached = cachedByRank.get(item.rank)
    if (cached && cached.title && cached.artist) {
      fromCache += 1
      return { ...cached, year: item.year ?? cached.year ?? null, spotifyUrl: spotifyUrl ?? cached.spotifyUrl ?? null, rank: item.rank }
    }

    const sourceGenres = mapSourceGenres(item.genre).filter((genre) => validGenres.has(genre))
    const search = await deezerGetOptional(`/search/album?q=${encodeURIComponent(`${item.title} ${item.artist}`)}&limit=12`)
    const candidates = (search?.data ?? []).filter(
      (album) =>
        album &&
        album.id !== undefined &&
        album.id !== null &&
        (album.record_type === 'album' || album.record_type === 'ep') &&
        titleMatches(item.title, album.title) &&
        artistMatches(album.artist?.name, item.artist),
    )
    candidates.sort((left, right) => (left.record_type === 'album' ? 0 : 1) - (right.record_type === 'album' ? 0 : 1))
    const match = candidates[0]
    if (match) {
      const detail = await deezerGetOptional(`/album/${encodeURIComponent(String(match.id))}`)
      if (detail && detail.id !== undefined && detail.id !== null) {
        fromDeezer += 1
        const deezerGenres = mapDeezerGenres((detail.genres?.data ?? []).map((genre) => genre.name))
        const genres = [...new Set([...deezerGenres, ...sourceGenres])].filter((genre) => validGenres.has(genre)).slice(0, 3)
        const kind = detail.record_type === 'ep' ? 'ep' : 'album'
        const releaseDate = typeof detail.release_date === 'string' ? detail.release_date : ''
        return {
          rank: item.rank,
          id: `dz:${detail.id}`,
          deezerId: String(detail.id),
          title: (typeof detail.title === 'string' && detail.title.trim()) || item.title,
          artist: (typeof detail.artist?.name === 'string' && detail.artist.name.trim()) || item.artist,
          year: item.year ?? (releaseDate ? releaseDate.slice(0, 4) : null),
          kind,
          coverUrl: detail.cover_big ?? detail.cover_xl ?? detail.cover_medium ?? null,
          genres,
          nbTracks: Number(detail.nb_tracks) > 0 ? Number(detail.nb_tracks) : null,
          duration: Number(detail.duration) > 0 ? Number(detail.duration) : null,
          spotifyUrl,
        }
      }
    }

    const sourceMatch = await lookupFallbackAlbum(item.title, item.artist)
    if (sourceMatch) {
      fromOtherSources += 1
      return {
        rank: item.rank,
        id: sourceMatch.id,
        deezerId: null,
        title: sourceMatch.title || item.title,
        artist: sourceMatch.artist || item.artist,
        year: item.year ?? sourceMatch.year ?? null,
        kind: sourceMatch.kind === 'ep' ? 'ep' : 'album',
        coverUrl: sourceMatch.coverUrl ?? null,
        genres: sourceGenres,
        nbTracks: sourceMatch.nbTracks ?? null,
        duration: null,
        spotifyUrl: spotifyUrl ?? sourceMatch.spotifyUrl ?? null,
      }
    }

    fallback += 1
    return {
      rank: item.rank,
      id: `best:${item.rank}`,
      deezerId: null,
      title: item.title,
      artist: item.artist,
      year: item.year ?? null,
      kind: 'album',
      coverUrl: null,
      genres: sourceGenres,
      nbTracks: null,
      duration: null,
      spotifyUrl,
    }
  })

  const albums = results.filter(Boolean).sort((left, right) => left.rank - right.rank)
  if (albums.length !== 500) throw new Error(`Hasil best.json tidak 500 (${albums.length})`)
  const ids = new Set()
  const ranks = new Set()
  for (const album of albums) {
    if (!album || typeof album.rank !== 'number') throw new Error('Entri best tidak valid')
    if (ranks.has(album.rank)) throw new Error(`Rank duplikat: ${album.rank}`)
    ranks.add(album.rank)
    // ID boleh sama dengan katalog, tapi antar entri best harus unik.
    if (ids.has(album.id)) album.id = `best:${album.rank}`
    ids.add(album.id)
  }

  const failureRatio = stats.failures / Math.max(1, stats.requests + stats.failures)
  if (stats.failures > 0 && failureRatio > 0.1) {
    throw new Error(`Terlalu banyak permintaan gagal (${stats.failures}); best.json tidak ditulis.`)
  }

  const nextComparable = JSON.stringify(albums)
  const changed = previousComparable !== nextComparable
  if (changed) {
    const payload = { source: SOURCE_LABEL, generatedAt: new Date().toISOString(), albums }
    const tempPath = `${BEST_PATH}.tmp`
    await writeFile(tempPath, `${JSON.stringify(payload)}\n`, 'utf8')
    await rename(tempPath, BEST_PATH)
    console.log('best.json diperbarui.')
  } else {
    console.log('best.json tidak berubah.')
  }

  const withCover = albums.filter((album) => album.coverUrl).length
  const withGenres = albums.filter((album) => album.genres.length > 0).length
  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1)
  console.log(`Selesai dalam ${elapsed}s`)
  console.log(
    `Sumber katalog: ${fromCatalog}, cache: ${fromCache}, Deezer: ${fromDeezer}, MusicBrainz/Spotify/iTunes: ${fromOtherSources}, fallback tanpa cover: ${fallback}`,
  )
  console.log(`Cover terisi: ${withCover}/500; genre terisi: ${withGenres}/500`)
  console.log(`Request sukses: ${stats.requests}, gagal: ${stats.failures}, tidak ditemukan: ${stats.notFound}`)
}

main().catch((error) => {
  console.error(`GAGAL: ${error.message}`)
  process.exitCode = 1
})