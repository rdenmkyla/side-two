import { readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { EXTRA_GENRES, EXTRA_GENRE_NAMES, applyExtraGenres } from './extra-genres.mjs'
import { lookupFallbackAlbum } from './fallback-sources.mjs'
import {
  getSpotifyAlbums,
  isSpotifyQuotaError,
  searchAllSpotifyAlbumsByArtist,
  spotifyConfigured,
} from './spotify.mjs'

const API = 'https://api.deezer.com'
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CATALOG_PATH = path.join(ROOT, 'public', 'catalog.json')

const REQUEST_INTERVAL_MS = Number(process.env.DEEZER_INTERVAL_MS ?? 115)
const MAX_RETRIES = 4
const CONCURRENCY = 4
const MAX_ALBUMS_PER_ARTIST = 10
const MAX_NEW_RELEASES_PER_GENRE = 8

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
        headers: { 'user-agent': 'SideTwoCatalogUpdater/1.0' },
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
        const message = String(data.error.message ?? 'unknown error')
        if (code === 4 || response.status === 429 || response.status === 403) {
          lastError = new Error(`Batas permintaan Deezer: ${message}`)
          continue
        }
        if (code === 700 || code === 800 || response.status === 404) {
          stats.notFound += 1
          const notFound = new Error(`Tidak ditemukan: ${endpoint}`)
          notFound.notFound = true
          throw notFound
        }
        throw new Error(`Deezer error ${code}: ${message}`)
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
  throw new Error(`Gagal mengambil ${endpoint}: ${lastError?.message ?? 'unknown error'}`)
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

function normalizeName(value) {
  return normalizeText(value).replace(/^the /, '')
}

function dedupeKey(title, artist) {
  return `${normalizeText(title)}|${normalizeText(artist)}`
}

function looseTitleKey(title) {
  const base = normalizeText(title)
  const cleaned = base
    .replace(/\b(remaster(ed)?|deluxe|anniversary|expanded|edition|special|bonus|reissue|remixes?|version|mono|stereo)\b/g, ' ')
    .replace(/\b(19|20)\d{2}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return cleaned || base
}

function looseAlbumKey(title, artist) {
  return `${looseTitleKey(title)}|${normalizeText(artist)}`
}

function albumKind(recordType) {
  if (recordType === 'album') return 'album'
  if (recordType === 'ep') return 'ep'
  return null
}

function tokenMatches(text, alias) {
  const haystack = ` ${normalizeText(text)} `
  const needle = normalizeText(alias)
  if (!needle) return false
  return haystack.includes(` ${needle} `) || haystack.replace(/\s+/g, '').includes(needle.replace(/\s+/g, ''))
}

const GENRE_DEFINITIONS = [
  { name: 'African', deezerId: 2, query: 'African music', aliases: ['african', 'afro', 'afrobeat', 'afrobeats', 'amapiano'] },
  { name: 'Afrobeats', query: 'afrobeats', aliases: ['afrobeats', 'afrobeat', 'afro beats', 'afro pop'], artists: ['Burna Boy', 'Wizkid', 'Davido', 'Tems', 'Asake', 'Ayra Starr', 'Rema', 'Fireboy DML'] },
  { name: 'Alternative', deezerId: 85, query: 'Alternative', aliases: ['alternative', 'alt rock', 'indie rock', 'indie'] },
  { name: 'Ambient', query: 'ambient', aliases: ['ambient', 'ambient music'], artists: ['Brian Eno', 'Bonobo', 'Marconi Union', 'Moby', 'Air', 'Tycho', 'Nils Frahm', 'Olafur Arnalds'] },
  { name: 'Anime', query: 'anime', aliases: ['anime'], artists: ['RADWIMPS', 'LiSA', 'Kenshi Yonezu', 'Hiroyuki Sawano', 'Aimer', 'YOASOBI', 'Eve', 'Ado'] },
  { name: 'Asian', deezerId: 16, query: 'Asian music', aliases: ['asian', 'j-pop', 'k-pop', 'japanese', 'korean', 'mandopop', 'cpop'] },
  { name: 'Blues', deezerId: 153, query: 'Blues', aliases: ['blues'] },
  { name: 'Brazilian', deezerId: 75, query: 'Brazilian music', aliases: ['brazilian', 'mpb', 'samba', 'bossa nova', 'sertanejo', 'pagode'] },
  { name: 'Classical', deezerId: 98, query: 'Classical', aliases: ['classical', 'symphony', 'sonata', 'concerto', 'opera'] },
  { name: 'Country', query: 'country', aliases: ['country', 'country music'], artists: ['Johnny Cash', 'Shania Twain', 'Luke Combs', 'Morgan Wallen', 'Chris Stapleton', 'Kacey Musgraves', 'Dolly Parton', 'Willie Nelson'] },
  { name: 'Dance', deezerId: 113, query: 'Dance', aliases: ['dance', 'edm', 'electronic dance'] },
  { name: 'Disco', query: 'disco', aliases: ['disco'], artists: ['ABBA', 'Bee Gees', 'Donna Summer', 'Chic', 'Kool & The Gang', 'Earth Wind & Fire', 'Gloria Gaynor', 'Kylie Minogue'] },
  { name: 'Drum & Bass', query: 'drum and bass', aliases: ['drum and bass', 'drum & bass', 'dnb'], artists: ['Pendulum', 'Chase & Status', 'Netsky', 'Sub Focus', 'Noisia', 'Roni Size', 'High Contrast', 'London Elektricity'] },
  { name: 'Dubstep', query: 'dubstep', aliases: ['dubstep'], artists: ['Skrillex', 'Skream', 'Benga', 'Rusko', 'Flux Pavilion', 'Zomboy', 'Excision', 'Nero'] },
  { name: 'Electro', deezerId: 106, query: 'Electro', aliases: ['electro', 'electronic', 'electronica', 'idm', 'synth'] },
  { name: 'Emo', query: 'emo', aliases: ['emo'], artists: ['My Chemical Romance', 'Fall Out Boy', 'Paramore', 'Jimmy Eat World', 'Taking Back Sunday', 'Brand New', 'The Used', 'Dashboard Confessional'] },
  { name: 'Folk', deezerId: 466, query: 'Folk', aliases: ['folk', 'folk rock', 'singer songwriter'] },
  { name: 'Funk', query: 'funk', aliases: ['funk'], artists: ['James Brown', 'Prince', 'Parliament', 'Funkadelic', 'Kool & The Gang', 'Rick James', 'Jamiroquai', 'Vulfpeck'] },
  { name: 'Gospel', query: 'gospel', aliases: ['gospel', 'christian', 'worship'], artists: ['Kirk Franklin', 'Tasha Cobbs Leonard', 'Tamela Mann', 'Donnie McClurkin', 'Yolanda Adams', 'CeCe Winans', 'Marvin Sapp', 'Fred Hammond'] },
  { name: 'Hip Hop', deezerId: 116, query: 'Hip Hop', aliases: ['hip hop', 'hip-hop', 'rap'] },
  { name: 'House', query: 'house music', aliases: ['house', 'house music', 'deep house', 'tech house'], artists: ['Disclosure', 'Duke Dumont', 'Fisher', 'Chris Lake', 'Claptone', 'Kerri Chandler', 'Peggy Gou', 'Fred again..'] },
  { name: 'Indian', deezerId: 81, query: 'Indian music', aliases: ['indian', 'hindi', 'bollywood', 'punjabi', 'tamil', 'telugu'] },
  { name: 'Indie', query: 'indie', aliases: ['indie', 'indie rock', 'indie pop'], artists: ['Arctic Monkeys', 'Tame Impala', 'The Strokes', 'Vampire Weekend', 'The National', 'Interpol', 'Fleet Foxes', 'Bon Iver'] },
  { name: 'J-Pop', query: 'j-pop', aliases: ['j-pop', 'jpop', 'japanese pop'], artists: ['YOASOBI', 'Kenshi Yonezu', 'LiSA', 'RADWIMPS', 'Aimer', 'Ado', 'Official HIGE DANdism', 'King Gnu'] },
  { name: 'Jazz', deezerId: 129, query: 'Jazz', aliases: ['jazz', 'bebop', 'swing', 'bossa'] },
  { name: 'K-Pop', query: 'k-pop', aliases: ['k-pop', 'kpop', 'korean pop'], artists: ['BTS', 'BLACKPINK', 'TWICE', 'Stray Kids', 'NewJeans', 'SEVENTEEN', 'aespa', 'IVE'] },
  { name: 'Kids', deezerId: 95, query: 'Kids', aliases: ['kids', 'children', 'nursery', 'family'], artists: ['CoComelon', 'Pinkfong', 'Super Simple Songs', 'The Wiggles', 'Raffi', 'Disney', 'Bebefinn', 'Baby Shark'] },
  { name: 'Latin', deezerId: 197, query: 'Latin music', aliases: ['latin', 'latin pop', 'reggaeton', 'salsa', 'bachata', 'cumbia', 'merengue'] },
  { name: 'Lo-Fi', query: 'lo-fi', aliases: ['lo-fi', 'lofi', 'lo fi'], artists: ['Nujabes', 'Bonobo', 'Emancipator', 'Idealism', 'Jinsang', 'Saib', 'Sleepy Fish', 'Rude.'] },
  { name: 'Metal', deezerId: 464, query: 'Metal', aliases: ['metal', 'metalcore', 'heavy metal', 'thrash', 'death metal'] },
  { name: 'Pop', deezerId: 132, query: 'Pop', aliases: ['pop'] },
  { name: 'Punk', query: 'punk rock', aliases: ['punk', 'punk rock', 'pop punk'], artists: ['Green Day', 'The Offspring', 'Blink-182', 'Ramones', 'Sex Pistols', 'The Clash', 'Bad Religion', 'Rise Against'] },
  { name: 'R&B', deezerId: 165, query: 'R&B', aliases: ['r&b', 'rnb', 'rhythm and blues', 'contemporary r&b'] },
  { name: 'Reggae', deezerId: 144, query: 'Reggae', aliases: ['reggae', 'dancehall', 'roots reggae', 'ragga'] },
  { name: 'Rock', deezerId: 152, query: 'Rock', aliases: ['rock', 'classic rock', 'hard rock', 'punk rock'] },
  { name: 'Ska', query: 'ska', aliases: ['ska', 'ska punk', 'rocksteady'], artists: ['The Specials', 'Madness', 'Reel Big Fish', 'Streetlight Manifesto', 'Less Than Jake', 'Sublime', 'Toots & The Maytals', 'The Skatalites'] },
  { name: 'Soul', deezerId: 169, query: 'Soul', aliases: ['soul', 'neo soul', 'soul and funk', 'motown'] },
  { name: 'Soundtrack', deezerId: 173, query: 'soundtrack', aliases: ['soundtrack', 'ost', 'original motion picture', 'original television', 'score', 'film', 'game'], artists: ['Hans Zimmer', 'John Williams', 'Ennio Morricone', 'Ludwig Goransson', 'Alexandre Desplat', 'Michael Giacchino', 'Joe Hisaishi', 'Ramin Djawadi'] },
  { name: 'Techno', query: 'techno', aliases: ['techno'], artists: ['Charlotte de Witte', 'Amelie Lens', 'Nina Kraviz', 'Adam Beyer', 'Jeff Mills', 'Carl Cox', 'Richie Hawtin', 'Boris Brejcha'] },
  { name: 'Trap', query: 'trap music', aliases: ['trap', 'trap music', 'trap beat'], artists: ['Future', 'Young Thug', 'Migos', 'Gucci Mane', 'Chief Keef', 'Travis Scott', '21 Savage', 'Lil Baby'] },
]

function validateCatalog(catalog) {
  if (!catalog || typeof catalog !== 'object') throw new Error('catalog.json tidak valid')
  if (!Array.isArray(catalog.albums)) throw new Error('catalog.json tidak punya daftar albums')
  if (!Array.isArray(catalog.genres)) throw new Error('catalog.json tidak punya daftar genres')
}

async function writeGenresOnly() {
  const oldCatalog = JSON.parse(await readFile(CATALOG_PATH, 'utf8'))
  validateCatalog(oldCatalog)
  const genreNames = [...new Set([...oldCatalog.genres, ...EXTRA_GENRE_NAMES])].sort((a, b) => a.localeCompare(b))
  const valid = new Set(genreNames)
  const albums = oldCatalog.albums.map((entry) => ({
    ...entry,
    genres: Array.isArray(entry.genres) ? [...new Set(entry.genres.filter((genre) => valid.has(genre)))] : [],
  }))
  const result = applyExtraGenres(albums)
  const payload = {
    generatedAt: new Date().toISOString(),
    genres: genreNames,
    artistIds: oldCatalog.artistIds ?? {},
    albums,
  }
  const { generatedAt: _oldGeneratedAt, ...oldComparable } = oldCatalog
  const { generatedAt: _newGeneratedAt, ...newComparable } = payload
  if (JSON.stringify(oldComparable) !== JSON.stringify(newComparable)) {
    const tempPath = `${CATALOG_PATH}.tmp`
    await writeFile(tempPath, `${JSON.stringify(payload)}\n`, 'utf8')
    await rename(tempPath, CATALOG_PATH)
    console.log(`Genre diperluas: ${genreNames.length} genre, ${albums.length} album, ${result.tagged} album dapat tag baru (+${result.added} tag)`)
  } else {
    console.log(`Genre tidak berubah: ${genreNames.length} genre, ${albums.length} album`)
  }
}

async function main() {
  if (process.argv.includes('--genres-only')) {
    await writeGenresOnly()
    return
  }
  const startedAt = Date.now()
  const rawOld = await readFile(CATALOG_PATH, 'utf8')
  const oldCatalog = JSON.parse(rawOld)
  validateCatalog(oldCatalog)

  const genreNames = [...new Set([...oldCatalog.genres, ...GENRE_DEFINITIONS.map((genre) => genre.name), ...EXTRA_GENRE_NAMES])].sort((a, b) =>
    a.localeCompare(b),
  )
  const validGenres = new Set(genreNames)

  const albums = []
  const seenAlbumIds = new Set()
  const seenAlbumKeys = new Set()
  for (const entry of oldCatalog.albums) {
    const key = dedupeKey(entry.title, entry.artist)
    if (seenAlbumIds.has(entry.id) || seenAlbumKeys.has(key)) continue
    seenAlbumIds.add(entry.id)
    seenAlbumKeys.add(key)
    albums.push({
      ...entry,
      genres: Array.isArray(entry.genres) ? [...new Set(entry.genres.filter((genre) => validGenres.has(genre)))] : [],
    })
  }
  const oldIds = albums.map((entry) => entry.id)
  const oldCount = albums.length
  const existingById = new Map(albums.map((entry) => [entry.id, entry]))
  const existingByKey = new Map(albums.map((entry) => [dedupeKey(entry.title, entry.artist), entry]))
  const existingByLooseKey = new Map()
  for (const entry of albums) {
    const looseKey = looseAlbumKey(entry.title, entry.artist)
    if (!existingByLooseKey.has(looseKey)) existingByLooseKey.set(looseKey, entry)
  }
  const artistIds = new Map(Object.entries(oldCatalog.artistIds ?? {}).map(([name, id]) => [name, String(id)]))

  console.log(`Katalog awal: ${oldCount} album/EP, ${genreNames.length} genre`)

  // 1. Lengkapi data lama dari detail album Deezer.
  const incomplete = albums.filter(
    (entry) =>
      (entry.id.startsWith('dz:') && !entry.deezerId) ||
      !entry.year ||
      !Number.isFinite(Number(entry.nbTracks)) ||
      !Number.isFinite(Number(entry.duration)) ||
      (entry.kind !== 'album' && entry.kind !== 'ep'),
  )
  console.log(`Melengkapi data ${incomplete.length} entri lama...`)
  let enriched = 0
  let enrichedByFallback = 0
  await mapLimit(incomplete, CONCURRENCY, async (entry) => {
    let detail = null
    if (entry.deezerId) {
      try {
        detail = await deezerGet(`/album/${encodeURIComponent(entry.deezerId)}`)
      } catch (error) {
        if (!(error && error.notFound)) console.warn(`Detail lama gagal ${entry.id}: ${error.message}`)
      }
    }
    if (detail && detail.id) {
      const releaseDate = typeof detail.release_date === 'string' ? detail.release_date : ''
      if (releaseDate) entry.year = releaseDate.slice(0, 4)
      const kind = albumKind(detail.record_type)
      if (kind) entry.kind = kind
      const nbTracks = Number(detail.nb_tracks)
      if (Number.isFinite(nbTracks) && nbTracks > 0) entry.nbTracks = nbTracks
      const duration = Number(detail.duration)
      if (Number.isFinite(duration) && duration > 0) entry.duration = duration
      if (!entry.coverUrl) entry.coverUrl = detail.cover_big ?? detail.cover_xl ?? detail.cover_medium ?? null
      const artistName = typeof detail.artist?.name === 'string' ? detail.artist.name.trim() : ''
      const artistId = detail.artist?.id
      if (artistName && artistId) artistIds.set(artistName, String(artistId))
      enriched += 1
      return
    }
    const fallback = await lookupFallbackAlbum(entry.title, entry.artist)
    if (!fallback) return
    if (!entry.year && fallback.year) entry.year = fallback.year
    if (!entry.coverUrl && fallback.coverUrl) entry.coverUrl = fallback.coverUrl
    if (!Number.isFinite(Number(entry.nbTracks)) && fallback.nbTracks) entry.nbTracks = fallback.nbTracks
    if (!Number.isFinite(Number(entry.duration)) && fallback.duration) entry.duration = fallback.duration
    if (entry.kind !== 'album' && entry.kind !== 'ep' && fallback.kind) entry.kind = fallback.kind
    enriched += 1
    enrichedByFallback += 1
  })
  console.log(`Entri lama selesai dilengkapi: ${enriched}/${incomplete.length} (fallback non-Deezer: ${enrichedByFallback})`)

  // 2. Kumpulkan kandidat baru.
  const candidateById = new Map()
  function addCandidate(raw, genreName, artistOverride) {
    if (!raw || raw.id === undefined || raw.id === null) return
    if (!validGenres.has(genreName)) return
    const deezerId = String(raw.id)
    const recordType = typeof raw.record_type === 'string' ? raw.record_type : null
    if (recordType !== null && recordType !== 'album' && recordType !== 'ep' && recordType !== 'single') return
    const title = typeof raw.title === 'string' ? raw.title.trim() : ''
    const artist =
      (typeof artistOverride === 'string' && artistOverride.trim()) ||
      (typeof raw.artist?.name === 'string' ? raw.artist.name.trim() : typeof raw.artist === 'string' ? raw.artist.trim() : '')
    if (!title || !artist) return
    let candidate = candidateById.get(deezerId)
    if (!candidate) {
      candidate = {
        deezerId,
        title,
        artist,
        recordType,
        releaseDate: typeof raw.release_date === 'string' ? raw.release_date : null,
        coverUrl: raw.cover_big ?? raw.cover_medium ?? raw.cover_xl ?? null,
        nbTracks: Number(raw.nb_tracks) > 0 ? Number(raw.nb_tracks) : null,
        genres: new Set(),
      }
      candidateById.set(deezerId, candidate)
    }
    if (recordType === 'album' || recordType === 'ep') candidate.recordType = recordType
    if (!candidate.releaseDate && typeof raw.release_date === 'string') candidate.releaseDate = raw.release_date
    if (!candidate.coverUrl) candidate.coverUrl = raw.cover_big ?? raw.cover_medium ?? raw.cover_xl ?? null
    if (!candidate.nbTracks && Number(raw.nb_tracks) > 0) candidate.nbTracks = Number(raw.nb_tracks)
    candidate.genres.add(genreName)
  }

  async function addArtistAlbums(artistName, artistId, genres) {
    const data = await deezerGetOptional(`/artist/${encodeURIComponent(artistId)}/albums?limit=100`)
    if (!data || !Array.isArray(data.data)) return
    const items = data.data.filter((album) => {
      if (!album || album.id === undefined || album.id === null) return false
      if (!albumKind(album.record_type)) return false
      return typeof album.title === 'string' && album.title.trim().length > 0
    })
    if (items.length === 0) return
    const byPopularity = items
      .slice()
      .sort((left, right) => (Number(right.fans) || 0) - (Number(left.fans) || 0))
    const byDate = items
      .slice()
      .sort((left, right) => String(right.release_date ?? '').localeCompare(String(left.release_date ?? '')))
    const picked = new Map()
    for (const album of [...byPopularity.slice(0, 7), ...byDate.slice(0, 4)]) {
      if (picked.size >= MAX_ALBUMS_PER_ARTIST) break
      if (!picked.has(String(album.id))) picked.set(String(album.id), album)
    }
    for (const album of picked.values()) {
      for (const genre of genres) addCandidate(album, genre, artistName)
    }
  }

  async function resolveArtistId(artistName) {
    if (artistIds.has(artistName)) return artistIds.get(artistName)
    const data = await deezerGetOptional(`/search/artist?q=${encodeURIComponent(artistName)}&limit=8`)
    const results = Array.isArray(data?.data) ? data.data : []
    const target = normalizeName(artistName)
    if (!target) return null
    const match =
      results.find((artist) => normalizeName(artist?.name) === target) ??
      results.find((artist) => {
        const name = normalizeName(artist?.name)
        return name.length >= 4 && (name.includes(target) || target.includes(name))
      })
    if (!match || match.id === undefined || match.id === null) return null
    const id = String(match.id)
    artistIds.set(artistName, id)
    return id
  }

  const artistJobsByName = new Map()
  function queueArtist(name, genre, knownId) {
    const cleanName = String(name ?? '').trim()
    if (!cleanName || !validGenres.has(genre)) return
    const key = normalizeText(cleanName)
    if (!key) return
    if (knownId) artistIds.set(cleanName, String(knownId))
    const job = artistJobsByName.get(key) ?? { name: cleanName, id: null, genres: new Set() }
    if (!job.id) job.id = knownId ? String(knownId) : (artistIds.get(cleanName) ?? null)
    job.genres.add(genre)
    artistJobsByName.set(key, job)
  }

  console.log('Mengumpulkan kandidat dari Deezer...')

  // 2a/2b. Chart per genre, editorial, dan rilis baru.
  for (const genre of [...GENRE_DEFINITIONS, ...EXTRA_GENRES]) {
    if (genre.deezerId) {
      const chart = await deezerGetOptional(`/chart/${genre.deezerId}/albums?limit=50`)
      for (const album of chart?.data ?? []) addCandidate(album, genre.name)

      const editorial = await deezerGetOptional(`/editorial/${genre.deezerId}/charts`)
      for (const album of editorial?.albums?.data ?? []) addCandidate(album, genre.name)

      const releases = await deezerGetOptional(`/editorial/${genre.deezerId}/releases?limit=50`)
      for (const album of releases?.data ?? []) addCandidate(album, genre.name)


    }
    for (const artistName of genre.artists ?? []) queueArtist(artistName, genre.name)

    const search = await deezerGetOptional(`/search/album?q=${encodeURIComponent(genre.query)}&limit=100&order=RANKING`)
    const minYear = new Date().getFullYear() - 1
    let added = 0
    for (const album of search?.data ?? []) {
      if (added >= MAX_NEW_RELEASES_PER_GENRE) break
      if (!album || album.id === undefined || album.id === null) continue
      if (!albumKind(album.record_type)) continue
      const releaseDate = typeof album.release_date === 'string' ? album.release_date : ''
      const releaseYear = Number(releaseDate.slice(0, 4))
      if (!Number.isFinite(releaseYear) || releaseYear < minYear) continue
      const title = typeof album.title === 'string' ? album.title.trim() : ''
      const artistName = typeof album.artist?.name === 'string' ? album.artist.name.trim() : ''
      if (!title || !artistName) continue
      const haystack = `${title} ${artistName}`
      if (!genre.aliases.some((alias) => tokenMatches(haystack, alias))) continue
      addCandidate(album, genre.name, artistName)
      added += 1
    }
  }

  // 2c. Artis yang sudah ada di katalog.
  const existingArtistGenres = new Map()
  for (const entry of albums) {
    const artist = String(entry.artist ?? '').trim()
    if (!artist) continue
    const key = normalizeText(artist)
    const current = existingArtistGenres.get(key) ?? { name: artist, genres: new Set() }
    for (const genre of entry.genres) current.genres.add(genre)
    existingArtistGenres.set(key, current)
  }
  for (const { name, genres } of existingArtistGenres.values()) {
    for (const genre of genres) queueArtist(name, genre, artistIds.get(name))
  }

  // Selesaikan artis yang belum punya ID Deezer.
  const unresolved = [...artistJobsByName.values()].filter((job) => !job.id)
  console.log(`Mencari ${unresolved.length} artis di Deezer...`)
  await mapLimit(unresolved, CONCURRENCY, async (job) => {
    const id = await resolveArtistId(job.name)
    if (id) job.id = id
  })

  const uniqueArtistJobs = new Map()
  for (const job of artistJobsByName.values()) {
    if (!job.id) continue
    const target = uniqueArtistJobs.get(job.id) ?? { name: job.name, genres: new Set() }
    for (const genre of job.genres) target.genres.add(genre)
    uniqueArtistJobs.set(job.id, target)
  }
  console.log(`Mengambil album dari ${uniqueArtistJobs.size} artis...`)
  await mapLimit([...uniqueArtistJobs.entries()], 3, async ([artistId, job]) => {
    await addArtistAlbums(job.name, artistId, job.genres)
  })

  console.log(`Kandidat unik terkumpul: ${candidateById.size}`)

  // 2d. Kandidat dari Spotify (album/EP) jika kredensial tersedia.
  const spotifyCandidates = new Map()
  const spotifyMaxArtists = Number(process.env.SPOTIFY_MAX_ARTISTS ?? 0)
  if (spotifyConfigured()) {
    const missingSpotifyByArtist = new Map()
    for (const entry of albums) {
      const key = normalizeText(entry.artist)
      const stat = missingSpotifyByArtist.get(key) ?? { total: 0, missing: 0 }
      stat.total += 1
      if (!entry.spotifyUrl) stat.missing += 1
      missingSpotifyByArtist.set(key, stat)
    }
    const spotifyArtistJobs = [...artistJobsByName.values()]
      .filter((job) => [...job.genres].some((genre) => validGenres.has(genre)))
      .map((job) => {
        const stat = missingSpotifyByArtist.get(normalizeText(job.name))
        const missing = stat ? stat.missing : 1
        return { job, missing }
      })
      .filter((item) => item.missing > 0)
      .sort((left, right) => right.missing - left.missing)
      .map((item) => item.job)
    const limitedJobs = spotifyMaxArtists > 0 ? spotifyArtistJobs.slice(0, spotifyMaxArtists) : spotifyArtistJobs
    console.log(`Mengumpulkan kandidat album dari Spotify untuk ${limitedJobs.length} artis...`)
    let spotifyArtistsDone = 0
    for (const job of limitedJobs) {
      spotifyArtistsDone += 1
      try {
        const spotifyAlbums = await searchAllSpotifyAlbumsByArtist(job.name, { maxPages: 2 })
        for (const album of spotifyAlbums) {
          if (!album || !album.spotifyId || album.albumType === 'compilation') continue
          const isAlbum = album.albumType === 'album'
          const isEp =
            album.albumType === 'single' && album.nbTracks !== null && album.nbTracks >= 4 && album.nbTracks <= 6
          if (!isAlbum && !isEp) continue
          const candidate = spotifyCandidates.get(album.spotifyId) ?? {
            spotifyId: album.spotifyId,
            spotifyUrl: album.spotifyUrl,
            title: album.title,
            artist: album.artist,
            year: album.year,
            kind: isEp ? 'ep' : 'album',
            coverUrl: album.coverUrl,
            nbTracks: album.nbTracks,
            duration: null,
            genres: new Set(),
          }
          for (const genre of job.genres) {
            if (validGenres.has(genre)) candidate.genres.add(genre)
          }
          spotifyCandidates.set(album.spotifyId, candidate)
        }
      } catch (error) {
        if (isSpotifyQuotaError(error)) {
          console.warn(`Spotify dilewati: ${error.message}`)
          break
        }
        console.warn(`Spotify artis gagal ${job.name}: ${error.message}`)
      }
      if (spotifyArtistsDone % 100 === 0) console.log(`Spotify: ${spotifyArtistsDone}/${limitedJobs.length} artis...`)
    }
    console.log(`Kandidat Spotify terkumpul: ${spotifyCandidates.size} album/EP`)
  }

  // 3. Gabungkan kandidat ke katalog (dedupe ID / judul+artis, buang single).
  const pendingByKey = new Map()
  const pending = []
  for (const candidate of candidateById.values()) {
    const id = `dz:${candidate.deezerId}`
    const existing = existingById.get(id)
    if (existing) {
      for (const genre of candidate.genres) {
        if (validGenres.has(genre) && !existing.genres.includes(genre)) existing.genres.push(genre)
      }
      continue
    }
    const key = dedupeKey(candidate.title, candidate.artist)
    if (existingByKey.has(key)) continue
    const duplicate = pendingByKey.get(key)
    if (duplicate) {
      for (const genre of candidate.genres) duplicate.genres.add(genre)
      continue
    }
    const copy = { ...candidate, genres: new Set(candidate.genres) }
    pendingByKey.set(key, copy)
    pending.push(copy)
  }

  console.log(`Mengambil detail ${pending.length} kandidat album/EP...
`)
  let addedCount = 0
  let addedByFallback = 0
  await mapLimit(pending, CONCURRENCY, async (candidate) => {
    let detail = null
    try {
      detail = await deezerGet(`/album/${encodeURIComponent(candidate.deezerId)}`)
    } catch (error) {
      if (!(error && error.notFound)) console.warn(`Detail kandidat gagal ${candidate.deezerId}: ${error.message}`)
    }
    const genres = [...candidate.genres].filter((genre) => validGenres.has(genre))
    if (genres.length === 0) return
    if (detail && detail.id !== undefined && detail.id !== null) {
      const kind = albumKind(detail.record_type)
      if (kind) {
        const deezerId = String(detail.id)
        const id = `dz:${deezerId}`
        if (existingById.has(id)) return
        const title = typeof detail.title === 'string' && detail.title.trim() ? detail.title.trim() : candidate.title
        const artist =
          (typeof detail.artist?.name === 'string' && detail.artist.name.trim()) || candidate.artist
        const key = dedupeKey(title, artist)
        if (existingByKey.has(key)) return
        const releaseDate =
          typeof detail.release_date === 'string' && detail.release_date ? detail.release_date : candidate.releaseDate
        const nbTracks = Number(detail.nb_tracks) > 0 ? Number(detail.nb_tracks) : candidate.nbTracks
        const duration = Number(detail.duration) > 0 ? Number(detail.duration) : null
        const entry = {
          id,
          deezerId,
          title,
          artist,
          year: releaseDate ? String(releaseDate).slice(0, 4) : null,
          kind,
          coverUrl: detail.cover_big ?? detail.cover_xl ?? detail.cover_medium ?? candidate.coverUrl ?? null,
          genres,
          nbTracks: nbTracks ?? null,
          duration,
        }
        existingById.set(id, entry)
        existingByKey.set(key, entry)
        const looseKey = looseAlbumKey(title, artist)
        if (!existingByLooseKey.has(looseKey)) existingByLooseKey.set(looseKey, entry)
        albums.push(entry)
        addedCount += 1
        return
      }
    }
    const fallback = await lookupFallbackAlbum(candidate.title, candidate.artist)
    if (!fallback) return
    if (existingById.has(fallback.id)) return
    const title = fallback.title || candidate.title
    const artist = fallback.artist || candidate.artist
    const key = dedupeKey(title, artist)
    if (existingByKey.has(key)) return
    const entry = {
      id: fallback.id,
      deezerId: null,
      title,
      artist,
      year: fallback.year ?? (candidate.releaseDate ? String(candidate.releaseDate).slice(0, 4) : null),
      kind: fallback.kind === 'ep' ? 'ep' : 'album',
      coverUrl: fallback.coverUrl ?? candidate.coverUrl ?? null,
      genres,
      nbTracks: fallback.nbTracks ?? candidate.nbTracks ?? null,
      duration: null,
      spotifyUrl: fallback.spotifyUrl ?? null,
    }
    existingById.set(entry.id, entry)
    existingByKey.set(key, entry)
    albums.push(entry)
    addedCount += 1
    addedByFallback += 1
  })

  // 3b. Gabungkan kandidat Spotify: lengkapi spotifyUrl pada entri lama, tambah album/EP baru.
  let addedBySpotify = 0
  if (spotifyCandidates.size > 0) {
    const pendingSpotifyByKey = new Map()
    for (const candidate of spotifyCandidates.values()) {
      const id = `spotify:${candidate.spotifyId}`
      const existingByIdEntry = existingById.get(id)
      if (existingByIdEntry) {
        if (!existingByIdEntry.spotifyUrl && candidate.spotifyUrl) existingByIdEntry.spotifyUrl = candidate.spotifyUrl
        for (const genre of candidate.genres) {
          if (validGenres.has(genre) && !existingByIdEntry.genres.includes(genre)) existingByIdEntry.genres.push(genre)
        }
        continue
      }
      const key = dedupeKey(candidate.title, candidate.artist)
      const looseKey = looseAlbumKey(candidate.title, candidate.artist)
      const existing = existingByKey.get(key) ?? existingByLooseKey.get(looseKey)
      if (existing) {
        if (!existing.spotifyUrl && candidate.spotifyUrl) existing.spotifyUrl = candidate.spotifyUrl
        for (const genre of candidate.genres) {
          if (validGenres.has(genre) && !existing.genres.includes(genre)) existing.genres.push(genre)
        }
        continue
      }
      const duplicate = pendingSpotifyByKey.get(key)
      if (duplicate) {
        for (const genre of candidate.genres) duplicate.genres.add(genre)
        continue
      }
      pendingSpotifyByKey.set(key, candidate)
    }
    const spotifyNew = [...pendingSpotifyByKey.values()]
    if (spotifyNew.length > 0) {
      console.log(`Mengambil detail ${spotifyNew.length} kandidat Spotify...`)
      let spotifyDetails = []
      try {
        spotifyDetails = await getSpotifyAlbums(spotifyNew.map((candidate) => candidate.spotifyId))
      } catch (error) {
        console.warn(`Detail Spotify gagal: ${error.message}`)
      }
      const detailById = new Map(spotifyDetails.map((album) => [album.spotifyId, album]))
      for (const candidate of spotifyNew) {
        const id = `spotify:${candidate.spotifyId}`
        if (existingById.has(id)) continue
        const detail = detailById.get(candidate.spotifyId)
        const title = detail?.title || candidate.title
        const artist = detail?.artist || candidate.artist
        const key = dedupeKey(title, artist)
        const looseKey = looseAlbumKey(title, artist)
        const existing = existingByKey.get(key) ?? existingByLooseKey.get(looseKey)
        if (existing) {
          if (!existing.spotifyUrl) existing.spotifyUrl = detail?.spotifyUrl ?? candidate.spotifyUrl ?? null
          continue
        }
        const genres = [...candidate.genres].filter((genre) => validGenres.has(genre))
        if (genres.length === 0) continue
        const entry = {
          id,
          deezerId: null,
          title,
          artist,
          year: detail?.year ?? candidate.year ?? null,
          kind: detail?.kind === 'ep' ? 'ep' : candidate.kind,
          coverUrl: detail?.coverUrl ?? candidate.coverUrl ?? null,
          genres,
          nbTracks: detail?.nbTracks ?? candidate.nbTracks ?? null,
          duration: detail?.duration ?? null,
          spotifyUrl: detail?.spotifyUrl ?? candidate.spotifyUrl ?? null,
        }
        existingById.set(id, entry)
        existingByKey.set(key, entry)
        if (!existingByLooseKey.has(looseKey)) existingByLooseKey.set(looseKey, entry)
        albums.push(entry)
        addedCount += 1
        addedBySpotify += 1
      }
    }
  }

  const extraGenreResult = applyExtraGenres(albums)
  console.log(`Genre tambahan diterapkan: ${extraGenreResult.tagged} album, +${extraGenreResult.added} tag`)

  // 4. Validasi sebelum menulis.
  if (albums.length < oldCount) {
    throw new Error(`Jumlah album berkurang (${oldCount} -> ${albums.length}); file tidak ditulis.`)
  }
  for (const id of oldIds) {
    if (!existingById.has(id)) throw new Error(`Entri lama hilang: ${id}; file tidak ditulis.`)
  }
  const seenIds = new Set()
  const seenKeys = new Set()
  for (const entry of albums) {
    if (seenIds.has(entry.id)) throw new Error(`Duplikat ID: ${entry.id}; file tidak ditulis.`)
    seenIds.add(entry.id)
    const key = dedupeKey(entry.title, entry.artist)
    if (seenKeys.has(key)) throw new Error(`Duplikat album: ${entry.title} - ${entry.artist}; file tidak ditulis.`)
    seenKeys.add(key)
  }
  const failureRatio = stats.failures / Math.max(1, stats.requests + stats.failures)
  if (stats.failures > 0 && failureRatio > 0.1) {
    throw new Error(`Terlalu banyak permintaan gagal (${stats.failures}); file tidak ditulis.`)
  }
  if (incomplete.length > 0 && enriched < incomplete.length * 0.5) {
    throw new Error(`Sebagian besar data lama gagal dilengkapi (${enriched}/${incomplete.length}); file tidak ditulis.`)
  }
  if (oldCount > 0 && albums.length < oldCount * 0.95) {
    throw new Error('Hasil katalog jauh berkurang; file tidak ditulis.')
  }
  if (albums.length === 0) throw new Error('Katalog kosong; file tidak ditulis.')

  albums.sort((left, right) => left.title.localeCompare(right.title))

  const payload = {
    generatedAt: new Date().toISOString(),
    genres: genreNames,
    artistIds: Object.fromEntries([...artistIds.entries()].sort(([a], [b]) => a.localeCompare(b))),
    albums,
  }

  // 5. Tulis hanya jika isi berubah (generatedAt tidak memicu commit kosong).
  const { generatedAt: _oldGeneratedAt, ...oldComparable } = oldCatalog
  const { generatedAt: _newGeneratedAt, ...newComparable } = payload
  const catalogChanged = JSON.stringify(oldComparable) !== JSON.stringify(newComparable)

  if (catalogChanged) {
    const tempCatalog = `${CATALOG_PATH}.tmp`
    await writeFile(tempCatalog, `${JSON.stringify(payload)}\n`, 'utf8')
    await rename(tempCatalog, CATALOG_PATH)
    console.log('catalog.json diperbarui.')
  } else {
    console.log('catalog.json tidak berubah.')
  }
  const withYear = albums.filter((entry) => entry.year).length
  const withDuration = albums.filter((entry) => Number(entry.duration) > 0).length
  const genreCounts = new Map(genreNames.map((genre) => [genre, 0]))
  for (const entry of albums) for (const genre of entry.genres) genreCounts.set(genre, (genreCounts.get(genre) ?? 0) + 1)
  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1)
  console.log(`Selesai dalam ${elapsed}s`)
  console.log(
    `Album/EP: ${oldCount} -> ${albums.length} (+${addedCount} baru, ${addedByFallback} via fallback non-Deezer, ${addedBySpotify} via Spotify)`,
  )
  console.log(`Tahun terisi: ${withYear}/${albums.length}; durasi terisi: ${withDuration}/${albums.length}`)
  console.log(`Request sukses: ${stats.requests}, gagal: ${stats.failures}, tidak ditemukan: ${stats.notFound}`)
  console.log(
    'Jumlah per genre: ' +
      genreNames.map((genre) => `${genre}=${genreCounts.get(genre) ?? 0}`).join(', '),
  )
}

main().catch((error) => {
  console.error(`GAGAL: ${error.message}`)
  process.exitCode = 1
})