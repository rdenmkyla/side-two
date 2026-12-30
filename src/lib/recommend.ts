import { getArtistTopAlbums, getArtistTopAlbumsByName, getGenreTopAlbums, getSimilarArtists } from './deezer'
import { compact, isStudioAlbumTitle, normalizeArtist, normalizeTitle, pickAlbumMatch, type SpotifySearchAlbum } from './match'
import { searchAlbums } from './spotifyApi'
import { AuthError } from './spotifyAuth'
import { readLibrary } from './storage'

export type RecommendationMode = 'similar' | 'explore'

export type SpotifyAlbum = {
  id: string
  title: string
  artists: string[]
  year: string | null
  coverUrl: string | null
  spotifyUrl: string
  genre: string | null
}

export type Recommendation = {
  album: SpotifyAlbum
  reason: string
  mode: RecommendationMode
}

export type RecommendationErrorCode = 'NO_CANDIDATES' | 'EXHAUSTED' | 'EMPTY_SEED'

export class RecommendationError extends Error {
  code: RecommendationErrorCode

  constructor(message: string, code: RecommendationErrorCode) {
    super(message)
    this.name = 'RecommendationError'
    this.code = code
  }
}

type Candidate = {
  title: string
  artist: string
  genre: string | null
  reason: string
}

const SIMILAR_ARTIST_LIMIT = 8
const ALBUMS_PER_ARTIST = 6
const GENRE_CHUNK_SIZE = 8
const RESOLVE_BATCH_SIZE = 6
const MAX_POOL_ATTEMPTS = 150

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]]
  }
  return copy
}

function titleCase(value: string): string {
  return value.replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function dedupeCandidates(candidates: Candidate[]): Candidate[] {
  const seen = new Set<string>()
  return candidates.filter((candidate) => {
    const key = `${compact(normalizeTitle(candidate.title))}|${compact(normalizeArtist(candidate.artist))}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

async function buildSimilarCandidates(seedArtist: string): Promise<Candidate[]> {
  const seed = seedArtist.trim()
  if (!seed) throw new RecommendationError('Pilih artis terlebih dahulu.', 'EMPTY_SEED')

  const seedKey = compact(normalizeArtist(seed))
  const similar = (await getSimilarArtists(seed))
    .filter((artist) => artist.name.trim().length > 0 && compact(normalizeArtist(artist.name)) !== seedKey)
    .slice(0, SIMILAR_ARTIST_LIMIT)

  const reason = `Karena Anda mendengarkan ${seed}.`
  let relatedError: unknown = null

  if (similar.length > 0) {
    const results = await Promise.allSettled(
      similar.map(async (artist) => {
        const albums = await getArtistTopAlbums(artist)
        return albums
          .filter((album) => isStudioAlbumTitle(album.title))
          .slice(0, ALBUMS_PER_ARTIST)
          .map<Candidate>((album) => ({
            title: album.title,
            artist: album.artist || artist.name,
            genre: album.genre,
            reason,
          }))
      }),
    )

    const fulfilled = results.filter(
      (result): result is PromiseFulfilledResult<Candidate[]> => result.status === 'fulfilled',
    )
    const relatedCandidates = dedupeCandidates(fulfilled.flatMap((result) => result.value))
    if (relatedCandidates.length > 0) return shuffle(relatedCandidates)

    const rejected = results.find((result): result is PromiseRejectedResult => result.status === 'rejected')
    if (rejected) relatedError = rejected.reason
  }

  // Deezer tidak selalu punya data artis terkait (mis. Kelompok Penerbang Roket):
  // pakai album populer dari artis seed sendiri agar rekomendasi tetap tersedia.
  try {
    const albums = await getArtistTopAlbumsByName(seed)
    const fallback = albums
      .filter((album) => isStudioAlbumTitle(album.title) && album.title.length > 0)
      .map<Candidate>((album) => ({
        title: album.title,
        artist: album.artist || seed,
        genre: album.genre,
        reason,
      }))
    if (fallback.length > 0) return shuffle(dedupeCandidates(fallback))
  } catch (err) {
    if (relatedError) throw relatedError
    throw err
  }

  if (relatedError) throw relatedError
  return []
}

async function buildGenreCandidates(tag: string): Promise<Candidate[]> {
  const cleanTag = tag.trim()
  if (!cleanTag) throw new RecommendationError('Pilih genre terlebih dahulu.', 'EMPTY_SEED')

  const label = titleCase(cleanTag)
  const albums = await getGenreTopAlbums(cleanTag)
  const reason = `Karena Anda memilih genre ${label}.`
  const candidates = dedupeCandidates(
    albums
      .filter((album) => album.title.length > 0 && album.artist.length > 0 && isStudioAlbumTitle(album.title))
      .map((album) => ({ title: album.title, artist: album.artist, genre: label, reason })),
  )

  // Eksplorasi menampilkan album populer dulu: acak hanya di dalam blok kecil sesuai peringkat Deezer.
  const ordered: Candidate[] = []
  for (let index = 0; index < candidates.length; index += GENRE_CHUNK_SIZE) {
    ordered.push(...shuffle(candidates.slice(index, index + GENRE_CHUNK_SIZE)))
  }
  return ordered
}

function quoteSafe(value: string): string {
  return value.replace(/"/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100)
}

async function findSpotifyMatch(title: string, artist: string): Promise<SpotifySearchAlbum | null> {
  const strict = await searchAlbums(`album:"${quoteSafe(title)}" artist:"${quoteSafe(artist)}"`)
  const strictMatch = pickAlbumMatch(title, artist, strict)
  if (strictMatch) return strictMatch

  const broad = await searchAlbums(`${quoteSafe(title)} ${quoteSafe(artist)}`)
  return pickAlbumMatch(title, artist, broad)
}

async function resolveCandidate(candidate: Candidate, mode: RecommendationMode): Promise<Recommendation | null> {
  const match = await findSpotifyMatch(candidate.title, candidate.artist)
  if (!match) return null
  return {
    mode,
    reason: candidate.reason,
    album: {
      id: match.id,
      title: match.name,
      artists: (match.artists ?? []).map((artist) => artist.name),
      year: match.release_date ? match.release_date.slice(0, 4) : null,
      coverUrl: match.images[0]?.url ?? null,
      spotifyUrl: match.external_urls.spotify,
      genre: candidate.genre,
    },
  }
}

function excludedAlbumIds(): Set<string> {
  const library = readLibrary()
  return new Set([...library.heard, ...library.disliked])
}

export class RecommendationPool {
  private readonly mode: RecommendationMode
  private readonly seed: string
  private queue: Candidate[] | null = null
  private buffer: Recommendation[] = []
  private seenIds = new Set<string>()
  private attempts = 0
  private exhausted = false
  private filling: Promise<void> | null = null

  constructor(mode: RecommendationMode, seed: string, seenIds: string[] = []) {
    this.mode = mode
    this.seed = seed
    for (const id of seenIds) this.seenIds.add(id)
  }

  async next(): Promise<Recommendation> {
    if (this.buffer.length === 0) await this.fillBuffer()
    const recommendation = this.buffer.shift()
    if (!recommendation) {
      throw new RecommendationError(
        'Kandidat album untuk pilihan ini sudah habis. Coba artis atau genre lain.',
        'EXHAUSTED',
      )
    }
    return recommendation
  }

  async prefetch(): Promise<void> {
    if (this.buffer.length >= 2 || this.exhausted) return
    try {
      await this.fillBuffer()
    } catch {
      // Prefetch opsional; error sebenarnya akan muncul saat pengguna menekan Ganti Rekomendasi.
    }
  }

  private fillBuffer(): Promise<void> {
    if (!this.filling) {
      this.filling = this.doFill().finally(() => {
        this.filling = null
      })
    }
    return this.filling
  }

  private async ensureQueue(): Promise<Candidate[]> {
    if (this.queue) return this.queue
    const built =
      this.mode === 'similar' ? await buildSimilarCandidates(this.seed) : await buildGenreCandidates(this.seed)
    if (built.length === 0) {
      throw new RecommendationError(
        'Tidak ada kandidat album untuk pilihan ini. Coba artis atau genre lain.',
        'NO_CANDIDATES',
      )
    }
    this.queue = built
    return built
  }

  private async doFill(): Promise<void> {
    let fatalError: unknown = null
    while (this.buffer.length < 2 && !this.exhausted && this.attempts < MAX_POOL_ATTEMPTS) {
      const queue = await this.ensureQueue()
      const batch = queue.splice(0, RESOLVE_BATCH_SIZE)
      if (batch.length === 0) {
        this.exhausted = true
        break
      }
      this.attempts += batch.length
      const excluded = excludedAlbumIds()
      const results = await Promise.allSettled(batch.map((candidate) => resolveCandidate(candidate, this.mode)))
      for (const result of results) {
        if (result.status === 'rejected') {
          const reason: unknown = result.reason
          if (
            reason instanceof AuthError &&
            (reason.code === 'NOT_LOGGED_IN' || reason.code === 'SESSION_EXPIRED' || reason.code === 'FORBIDDEN')
          ) {
            throw reason
          }
          if (reason instanceof AuthError && reason.code === 'TOKEN_FAILED') fatalError = reason
          continue
        }
        const recommendation = result.value
        if (!recommendation) continue
        if (excluded.has(recommendation.album.id) || this.seenIds.has(recommendation.album.id)) continue
        this.seenIds.add(recommendation.album.id)
        this.buffer.push(recommendation)
      }
    }
    if (this.buffer.length === 0 && fatalError) throw fatalError
  }
}
