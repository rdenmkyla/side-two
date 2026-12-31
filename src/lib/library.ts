export type AlbumKind = 'album' | 'ep'

export type CatalogEntry = {
  id: string
  deezerId: string
  title: string
  artist: string
  year: string | null
  kind: AlbumKind
  coverUrl: string | null
  genres: string[]
  nbTracks?: number | null
  duration?: number | null
  spotifyUrl?: string | null
}

type CatalogData = {
  genres: string[]
  albums: CatalogEntry[]
}

type BestAlbum = {
  rank: number
  id: string
  deezerId: string | null
  title: string
  artist: string
  year: string | null
  kind: AlbumKind
  coverUrl: string | null
  genres: string[]
  nbTracks?: number | null
  duration?: number | null
  spotifyUrl?: string | null
}

type BestData = {
  source: string
  albums: BestAlbum[]
}

export type LibraryAlbum = CatalogEntry & {
  bestRank?: number
}

export type LibraryData = {
  albums: LibraryAlbum[]
  byId: Map<string, LibraryAlbum>
  genres: string[]
  bestSource: string
  bestAlbums: LibraryAlbum[]
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function keyFor(title: string, artist: string): string {
  return `${normalizeText(title)}|${normalizeText(artist)}`
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Request failed: ${url}`)
  return (await response.json()) as T
}

export async function loadLibrary(): Promise<LibraryData> {
  const [catalog, best] = await Promise.all([
    fetchJson<CatalogData>('/catalog.json'),
    fetchJson<BestData>('/best.json'),
  ])
  if (!catalog || !Array.isArray(catalog.albums) || !Array.isArray(catalog.genres)) {
    throw new Error('Invalid catalog data')
  }
  if (!best || !Array.isArray(best.albums) || typeof best.source !== 'string') {
    throw new Error('Invalid best albums data')
  }
  if (catalog.albums.length === 0) throw new Error('Empty catalog')
  return buildLibrary(catalog, best)
}

function buildLibrary(catalog: CatalogData, best: BestData): LibraryData {
  const byId = new Map<string, LibraryAlbum>()
  const byKey = new Map<string, LibraryAlbum>()
  const albums: LibraryAlbum[] = []

  for (const entry of catalog.albums) {
    const album: LibraryAlbum = { ...entry, genres: [...entry.genres] }
    byId.set(album.id, album)
    byKey.set(keyFor(album.title, album.artist), album)
    albums.push(album)
  }

  const bestAlbums: LibraryAlbum[] = []
  const sortedBest = [...best.albums].sort((left, right) => left.rank - right.rank)
  for (const item of sortedBest) {
    const key = keyFor(item.title, item.artist)
    let album = byId.get(item.id) ?? byKey.get(key)
    if (!album) {
      album = {
        id: item.id,
        deezerId: item.deezerId ?? '',
        title: item.title,
        artist: item.artist,
        year: item.year,
        kind: item.kind,
        coverUrl: item.coverUrl,
        genres: [...item.genres],
        nbTracks: item.nbTracks ?? null,
        duration: item.duration ?? null,
        spotifyUrl: item.spotifyUrl ?? null,
      }
      byId.set(album.id, album)
      byKey.set(key, album)
      albums.push(album)
    } else {
      if (!album.spotifyUrl && item.spotifyUrl) album.spotifyUrl = item.spotifyUrl
      if (!album.coverUrl && item.coverUrl) album.coverUrl = item.coverUrl
      if (album.genres.length === 0 && item.genres.length > 0) album.genres = [...item.genres]
    }
    album.bestRank = item.rank
    bestAlbums.push(album)
  }

  const genreSet = new Set<string>(catalog.genres)
  for (const album of albums) for (const genre of album.genres) genreSet.add(genre)
  const genres = [...genreSet].sort((left, right) => left.localeCompare(right))

  return { albums, byId, genres, bestSource: best.source, bestAlbums }
}