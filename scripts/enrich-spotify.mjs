import { readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  artistMatches,
  isSpotifyQuotaError,
  lookupSpotifyAlbum,
  normalizeText,
  searchAllSpotifyAlbumsByArtist,
  spotifyConfigured,
  titleMatches,
} from './spotify.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CATALOG_PATH = path.join(ROOT, 'public', 'catalog.json')
const BEST_PATH = path.join(ROOT, 'public', 'best.json')

function parseArg(name, fallback) {
  const prefix = `--${name}=`
  const found = process.argv.find((arg) => arg.startsWith(prefix))
  if (!found) return fallback
  const value = Number(found.slice(prefix.length))
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback
}

function scoreMatch(album, candidate) {
  let score = 0
  if (normalizeText(album.title) === normalizeText(candidate.title)) score += 5
  else if (titleMatches(album.title, candidate.title)) score += 2
  if (normalizeText(album.artist) === normalizeText(candidate.artist)) score += 3
  else if (artistMatches(candidate.artist, album.artist)) score += 1
  if (album.year && candidate.year && album.year === candidate.year) score += 2
  if (candidate.albumType === 'album') score += 1
  if (candidate.albumType === 'compilation') score -= 1
  return score
}

function pickMatch(album, candidates) {
  let best = null
  let bestScore = 0
  for (const candidate of candidates) {
    if (!artistMatches(candidate.artist, album.artist)) continue
    if (!titleMatches(album.title, candidate.title)) continue
    const score = scoreMatch(album, candidate)
    if (score > bestScore) {
      best = candidate
      bestScore = score
    }
  }
  return best
}

function withTimeout(promise, ms, message) {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

async function writeJsonAtomic(filePath, payload) {
  const tempPath = `${filePath}.tmp`
  await writeFile(tempPath, `${JSON.stringify(payload)}\n`, 'utf8')
  await rename(tempPath, filePath)
}

async function main() {
  if (!spotifyConfigured()) {
    console.log('Spotify belum dikonfigurasi (SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET); enrich dilewati.')
    return
  }
  const maxArtists = parseArg('limit', Number(process.env.SPOTIFY_ENRICH_LIMIT ?? 0))
  const concurrency = Math.max(1, Math.min(8, parseArg('concurrency', Number(process.env.SPOTIFY_ENRICH_CONCURRENCY ?? 4))))
  const checkoutEvery = Math.max(10, parseArg('checkpoint', 50))
  const catalog = JSON.parse(await readFile(CATALOG_PATH, 'utf8'))
  const best = JSON.parse(await readFile(BEST_PATH, 'utf8'))
  const originalCatalogCount = catalog.albums.length

  const missingCatalog = catalog.albums.filter((album) => !album.spotifyUrl)
  const groups = new Map()
  for (const album of missingCatalog) {
    const key = normalizeText(album.artist)
    const group = groups.get(key) ?? { artist: album.artist, albums: [] }
    group.albums.push(album)
    groups.set(key, group)
  }
  const groupList = [...groups.values()].sort((left, right) => right.albums.length - left.albums.length)
  const limitedGroups = maxArtists > 0 ? groupList.slice(0, maxArtists) : groupList
  console.log(
    `Enrich Spotify: ${missingCatalog.length} album tanpa link, ${groupList.length} artis (memproses ${limitedGroups.length}), ${concurrency} worker...`,
  )

  let matchedCatalog = 0
  let requests = 0
  let failedArtists = 0
  let quotaStopped = false
  let nextIndex = 0
  let completed = 0
  let sinceCheckpoint = 0
  const startedAt = Date.now()

  async function processGroup(group) {
    const maxPages = Math.min(5, Math.max(1, Math.ceil(group.albums.length / 10)))
    const candidates = await withTimeout(
      searchAllSpotifyAlbumsByArtist(group.artist, { maxPages }),
      60000,
      'timeout 60s',
    )
    let matched = 0
    for (const album of group.albums) {
      const match = pickMatch(album, candidates)
      if (!match) continue
      album.spotifyUrl = match.spotifyUrl
      if (!album.coverUrl && match.coverUrl) album.coverUrl = match.coverUrl
      matched += 1
    }
    return matched
  }

  async function worker() {
    while (true) {
      if (quotaStopped) return
      const index = nextIndex
      if (index >= limitedGroups.length) return
      nextIndex += 1
      const group = limitedGroups[index]
      try {
        const matched = await processGroup(group)
        matchedCatalog += matched
        requests += 1
      } catch (error) {
        requests += 1
        if (isSpotifyQuotaError(error)) {
          if (!quotaStopped) {
            quotaStopped = true
            console.warn(`Enrich dihentikan: ${error.message}`)
          }
          return
        }
        failedArtists += 1
        console.warn(`Spotify artist gagal ${group.artist}: ${error.message}`)
      }
      completed += 1
      sinceCheckpoint += 1
      if (completed % 25 === 0) {
        const elapsed = Math.max(1, (Date.now() - startedAt) / 1000)
        const rate = (completed / elapsed).toFixed(1)
        console.log(
          `Spotify enrich: ${completed}/${limitedGroups.length} artis, ${matchedCatalog} album dapat link, ${failedArtists} gagal, ${rate} artis/dtk`,
        )
      }
      if (sinceCheckpoint >= checkoutEvery) {
        sinceCheckpoint = 0
        if (catalog.albums.length !== originalCatalogCount) throw new Error('Jumlah album katalog berubah saat enrich')
        await writeJsonAtomic(CATALOG_PATH, catalog)
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()))

  let matchedBest = 0
  const missingBest = best.albums.filter((album) => !album.spotifyUrl)
  async function bestWorker() {
    while (!quotaStopped && missingBest.length > 0) {
      const album = missingBest.shift()
      try {
        const match = await withTimeout(
          lookupSpotifyAlbum(album.title, album.artist),
          30000,
          'timeout 30s',
        )
        requests += 1
        if (match?.spotifyUrl) {
          album.spotifyUrl = match.spotifyUrl
          matchedBest += 1
        }
      } catch (error) {
        requests += 1
        if (isSpotifyQuotaError(error)) {
          if (!quotaStopped) {
            quotaStopped = true
            console.warn(`Enrich best dihentikan: ${error.message}`)
          }
          return
        }
        console.warn(`Spotify best gagal ${album.title}: ${error.message}`)
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => bestWorker()))

  if (catalog.albums.length !== originalCatalogCount) {
    throw new Error('Jumlah album katalog berubah saat enrich; file tidak ditulis.')
  }
  await writeJsonAtomic(CATALOG_PATH, catalog)
  if (matchedBest > 0) await writeJsonAtomic(BEST_PATH, best)
  const remaining = catalog.albums.filter((album) => !album.spotifyUrl).length
  console.log(
    `Selesai: +${matchedCatalog} link Spotify di catalog (sisa ${remaining}), +${matchedBest} di best.json, ${failedArtists} artis gagal, ${requests} artis/album diproses.`,
  )
}

main().catch((error) => {
  console.error(`GAGAL: ${error.message}`)
  process.exitCode = 1
})