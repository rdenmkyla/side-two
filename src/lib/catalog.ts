export type AlbumKind = 'album' | 'ep'

export type CatalogAlbum = {
  id: string
  deezerId: string | null
  title: string
  artists: string[]
  year: string | null
  genre: string | null
  kind: AlbumKind
  coverUrl: string | null
  spotifyUrl: string | null
  spotifyId: string | null
  releaseDate?: string | null
}

export type CatalogEntry = {
  id: string
  deezerId: string
  title: string
  artist: string
  year: string | null
  kind: AlbumKind
  coverUrl: string | null
  genres: string[]
}

export type CatalogData = {
  genres: string[]
  albums: CatalogEntry[]
}

let catalogPromise: Promise<CatalogData> | null = null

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

export function loadCatalog(): Promise<CatalogData> {
  if (!catalogPromise) {
    catalogPromise = fetch('/catalog.json')
      .then(async (response) => {
        if (!response.ok) throw new Error('catalog-failed')
        const data = (await response.json()) as CatalogData
        if (!data || !Array.isArray(data.genres) || !Array.isArray(data.albums)) {
          throw new Error('catalog-invalid')
        }
        return data
      })
      .catch((error: unknown) => {
        catalogPromise = null
        throw error
      })
  }
  return catalogPromise
}

export function catalogToAlbum(entry: CatalogEntry): CatalogAlbum {
  const query = [entry.title, entry.artist].filter(Boolean).join(' ')
  return {
    id: entry.id,
    deezerId: entry.deezerId,
    title: entry.title,
    artists: [entry.artist],
    year: entry.year,
    genre: entry.genres[0] ?? null,
    kind: entry.kind,
    coverUrl: entry.coverUrl,
    spotifyUrl: `https://open.spotify.com/search/${encodeURIComponent(query)}`,
    spotifyId: null,
    releaseDate: null,
  }
}

export function dailyIndexForDate(count: number, date: Date = new Date()): number {
  if (count <= 0) return 0
  const dayNumber = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000)
  return ((dayNumber % count) + count) % count
}

export function dateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function formatDate(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }).format(date)
  } catch {
    return ''
  }
}

export function searchCatalog(catalog: CatalogData, query: string, limit = 80): { items: CatalogEntry[]; total: number } {
  const text = normalizeText(query)
  if (!text) return { items: [], total: 0 }
  const tokens = text.split(' ').filter(Boolean)
  const matches = catalog.albums.filter((entry) => {
    const haystack = normalizeText(`${entry.title} ${entry.artist} ${entry.genres.join(' ')}`)
    return tokens.every((token) => haystack.includes(token))
  })
  return { items: matches.slice(0, limit), total: matches.length }
}

export function genreEntries(catalog: CatalogData, genre: string): CatalogEntry[] {
  return catalog.albums
    .filter((entry) => entry.genres.includes(genre))
    .slice()
    .sort((left, right) => left.title.localeCompare(right.title))
}

export function genreCounts(catalog: CatalogData): Map<string, number> {
  const counts = new Map<string, number>()
  for (const genre of catalog.genres) counts.set(genre, 0)
  for (const entry of catalog.albums) {
    for (const genre of entry.genres) counts.set(genre, (counts.get(genre) ?? 0) + 1)
  }
  return counts
}
