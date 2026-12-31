import { readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { EXTRA_GENRES, EXTRA_GENRE_NAMES, applyExtraGenres } from './extra-genres.mjs'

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
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function normalizeName(value) {
  return normalizeText(value).replace(/^the /, '')
}

function dedupeKey(title, artist) {
  return `${normalizeText(title)}|${normalizeText(artist)}`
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

function pad2(value) {
  return String(value).padStart(2, '0')
}

function dayNumberUTC(date) {
  return Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86400000)
}

function dateKeyFromDay(dayNum) {
  const date = new Date(dayNum * 86400000)
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`
}

function dayFromKey(key) {
  const [year, month, day] = key.split('-').map(Number)
  return Math.floor(Date.UTC(year, month - 1, day) / 86400000)
}

function hashString(value) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function compareAlbums(left, right) {
  const byTitle = left.title.localeCompare(right.title)
  return byTitle !== 0 ? byTitle : left.id.localeCompare(right.id)
}

function buildSchedule(albums, genreOrder, oldDays, now = new Date()) {
  const albumById = new Map(albums.map((album) => [album.id, album]))
  for (const [date, id] of Object.entries(oldDays)) {
    if (!albumById.has(id)) throw new Error(`Jadwal lama menunjuk album yang tidak ada: ${date} -> ${id}`)
  }
  const days = { ...oldDays }
  const todayDay = dayNumberUTC(now)
  const startDay = todayDay
  const endDay = todayDay + 59
  const usage = new Map()
  const addUsage = (dayNum, id) => {
    const list = usage.get(id) ?? []
    list.push(dayNum)
    usage.set(id, list)
  }
  const daysByNum = new Map()
  const genreLastUsed = new Map()
  for (const [key, id] of Object.entries(days)) {
    const dayNum = dayFromKey(key)
    daysByNum.set(dayNum, id)
    addUsage(dayNum, id)
    const album = albumById.get(id)
    for (const genre of album?.genres ?? []) {
      genreLastUsed.set(genre, Math.max(genreLastUsed.get(genre) ?? -Infinity, dayNum))
    }
  }
  const albumsByGenre = new Map(
    genreOrder.map((genre) => [genre, albums.filter((album) => album.genres?.includes(genre)).sort(compareAlbums)]),
  )
  let generated = 0
  for (let dayNum = startDay; dayNum <= endDay; dayNum += 1) {
    const key = dateKeyFromDay(dayNum)
    if (days[key]) continue
    let prevGenre = null
    for (let back = 1; back <= 7; back += 1) {
      const previousId = daysByNum.get(dayNum - back)
      const previousAlbum = previousId ? albumById.get(previousId) : null
      if (previousAlbum) {
        prevGenre = previousAlbum.genres?.[0] ?? null
        break
      }
    }
    const isUsedRecently = (id) => {
      const list = usage.get(id)
      return Boolean(list && list.some((usedDay) => Math.abs(usedDay - dayNum) < 365))
    }
    const candidates = []
    genreOrder.forEach((genre, index) => {
      if (genre === prevGenre) return
      const pool = (albumsByGenre.get(genre) ?? []).filter(
        (album) => !isUsedRecently(album.id) && (!prevGenre || !album.genres?.includes(prevGenre)),
      )
      if (pool.length > 0) candidates.push({ genre, index, last: genreLastUsed.get(genre) ?? -Infinity, pool })
    })
    candidates.sort((left, right) => left.last - right.last || left.index - right.index)
    let chosen = null
    if (candidates.length > 0) {
      const best = candidates[0]
      chosen = best.pool[hashString(`${key}|${best.genre}`) % best.pool.length]
    } else {
      const fallback = albums.filter((album) => !isUsedRecently(album.id)).sort(compareAlbums)
      if (fallback.length > 0) chosen = fallback[hashString(key) % fallback.length]
    }
    if (!chosen) throw new Error(`Tidak ada album tersedia untuk jadwal ${key}`)
    days[key] = chosen.id
    daysByNum.set(dayNum, chosen.id)
    addUsage(dayNum, chosen.id)
    for (const genre of chosen.genres ?? []) genreLastUsed.set(genre, dayNum)
    generated += 1
  }
  const sorted = Object.fromEntries(Object.keys(days).sort().map((key) => [key, days[key]]))
  return { days: sorted, generated }
}

function validateCatalog(catalog) {
  if (!catalog || typeof catalog !== 'object') throw new Error('catalog.json tidak valid')
  if (!Array.isArray(catalog.albums)) throw new Error('catalog.json tidak punya daftar albums')
  if (!Array.isArray(catalog.genres)) throw new Error('catalog.json tidak punya daftar genres')
}

async function writeScheduleOnly() {
  const catalog = JSON.parse(await readFile(CATALOG_PATH, 'utf8'))
  validateCatalog(catalog)
  const schedulePath = path.join(ROOT, 'public', 'schedule.json')
  let oldDays = {}
  try {
    const parsed = JSON.parse(await readFile(schedulePath, 'utf8'))
    if (parsed && typeof parsed === 'object' && parsed.days && typeof parsed.days === 'object') oldDays = parsed.days
  } catch {
    oldDays = {}
  }
  const genreOrder = [...catalog.genres].sort((a, b) => a.localeCompare(b))
  const { days, generated } = buildSchedule(catalog.albums, genreOrder, oldDays)
  const changed = generated > 0 || JSON.stringify(oldDays) !== JSON.stringify(days)
  if (!changed) {
    console.log('schedule.json tidak berubah.')
    return
  }
  const tempPath = `${schedulePath}.tmp`
  await writeFile(tempPath, `${JSON.stringify({ generatedAt: new Date().toISOString(), days }, null, 2)}\n`, 'utf8')
  await rename(tempPath, schedulePath)
  console.log(`Jadwal ditulis: ${Object.keys(days).length} hari (${generated} baru)`)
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
  const tempPath = `${CATALOG_PATH}.tmp`
  await writeFile(tempPath, `${JSON.stringify(payload)}\n`, 'utf8')
  await rename(tempPath, CATALOG_PATH)
  console.log(`Genre diperluas: ${genreNames.length} genre, ${albums.length} album, ${result.tagged} album dapat tag baru (+${result.added} tag)`)
}

async function main() {
  if (process.argv.includes('--genres-only')) {
    await writeGenresOnly()
    return
  }
  if (process.argv.includes('--schedule-only')) {
    await writeScheduleOnly()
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
  const artistIds = new Map(Object.entries(oldCatalog.artistIds ?? {}).map(([name, id]) => [name, String(id)]))

  console.log(`Katalog awal: ${oldCount} album/EP, ${genreNames.length} genre`)

  // 1. Lengkapi data lama dari detail album Deezer.
  const incomplete = albums.filter(
    (entry) =>
      !entry.year ||
      !entry.deezerId ||
      !Number.isFinite(Number(entry.nbTracks)) ||
      !Number.isFinite(Number(entry.duration)) ||
      (entry.kind !== 'album' && entry.kind !== 'ep'),
  )
  console.log(`Melengkapi data ${incomplete.length} entri lama...`)
  let enriched = 0
  await mapLimit(incomplete, CONCURRENCY, async (entry) => {
    if (!entry.deezerId) return
    let detail
    try {
      detail = await deezerGet(`/album/${encodeURIComponent(entry.deezerId)}`)
    } catch (error) {
      if (!(error && error.notFound)) console.warn(`Detail lama gagal ${entry.id}: ${error.message}`)
      return
    }
    if (!detail || !detail.id) return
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
  })
  console.log(`Entri lama selesai dilengkapi: ${enriched}/${incomplete.length}`)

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
  await mapLimit(pending, CONCURRENCY, async (candidate) => {
    let detail
    try {
      detail = await deezerGet(`/album/${encodeURIComponent(candidate.deezerId)}`)
    } catch (error) {
      if (!(error && error.notFound)) console.warn(`Detail kandidat gagal ${candidate.deezerId}: ${error.message}`)
      return
    }
    if (!detail || detail.id === undefined || detail.id === null) return
    const kind = albumKind(detail.record_type)
    if (!kind) return
    const deezerId = String(detail.id)
    const id = `dz:${deezerId}`
    if (existingById.has(id)) return
    const title = typeof detail.title === 'string' && detail.title.trim() ? detail.title.trim() : candidate.title
    const artist =
      (typeof detail.artist?.name === 'string' && detail.artist.name.trim()) || candidate.artist
    const key = dedupeKey(title, artist)
    if (existingByKey.has(key)) return
    const genres = [...candidate.genres].filter((genre) => validGenres.has(genre))
    if (genres.length === 0) return
    const releaseDate = typeof detail.release_date === 'string' && detail.release_date ? detail.release_date : candidate.releaseDate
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
    albums.push(entry)
    addedCount += 1
  })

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
  for (const entry of albums) {
    if (seenIds.has(entry.id)) throw new Error(`Duplikat ID: ${entry.id}; file tidak ditulis.`)
    seenIds.add(entry.id)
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

  // 5. Jadwal harian: 60 hari ke depan, tanggal lama tidak diubah.
  const schedulePath = path.join(ROOT, 'public', 'schedule.json')
  let oldSchedule = { days: {} }
  try {
    const parsed = JSON.parse(await readFile(schedulePath, 'utf8'))
    if (parsed && typeof parsed === 'object' && parsed.days && typeof parsed.days === 'object') {
      oldSchedule = parsed
    }
  } catch {
    oldSchedule = { days: {} }
  }
  const { days: scheduleDays, generated: scheduleGenerated } = buildSchedule(albums, genreNames, oldSchedule.days)
  const schedulePayload = {
    generatedAt: new Date().toISOString(),
    days: scheduleDays,
  }

  // 6. Tulis hanya jika isi berubah (generatedAt tidak memicu commit kosong).
  const { generatedAt: _oldGeneratedAt, ...oldComparable } = oldCatalog
  const { generatedAt: _newGeneratedAt, ...newComparable } = payload
  const catalogChanged = JSON.stringify(oldComparable) !== JSON.stringify(newComparable)
  const scheduleChanged =
    scheduleGenerated > 0 || JSON.stringify(oldSchedule.days ?? {}) !== JSON.stringify(scheduleDays)

  if (catalogChanged) {
    const tempCatalog = `${CATALOG_PATH}.tmp`
    await writeFile(tempCatalog, `${JSON.stringify(payload)}\n`, 'utf8')
    await rename(tempCatalog, CATALOG_PATH)
    console.log('catalog.json diperbarui.')
  } else {
    console.log('catalog.json tidak berubah.')
  }
  if (scheduleChanged) {
    const tempSchedule = `${schedulePath}.tmp`
    await writeFile(tempSchedule, `${JSON.stringify(schedulePayload, null, 2)}\n`, 'utf8')
    await rename(tempSchedule, schedulePath)
    console.log(`schedule.json diperbarui: ${Object.keys(scheduleDays).length} hari (${scheduleGenerated} baru).`)
  } else {
    console.log('schedule.json tidak berubah.')
  }

  const withYear = albums.filter((entry) => entry.year).length
  const withDuration = albums.filter((entry) => Number(entry.duration) > 0).length
  const genreCounts = new Map(genreNames.map((genre) => [genre, 0]))
  for (const entry of albums) for (const genre of entry.genres) genreCounts.set(genre, (genreCounts.get(genre) ?? 0) + 1)
  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1)
  console.log(`Selesai dalam ${elapsed}s`)
  console.log(`Album/EP: ${oldCount} -> ${albums.length} (+${addedCount} baru)`)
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