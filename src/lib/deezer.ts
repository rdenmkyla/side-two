export type SimilarArtist = {
  id: string
  name: string
}

export type DeezerAlbum = {
  id: string
  title: string
  artist: string
  genre: string | null
  kind: 'album' | 'ep'
  coverUrl: string | null
  year: string | null
  releaseDate: string | null
}

export type DeezerTrack = { title: string; duration: number }

export type DeezerAlbumDetails = {
  id: string
  title: string
  artist: string
  genre: string | null
  kind: 'album' | 'ep'
  coverUrl: string | null
  year: string | null
  releaseDate: string | null
  duration: number
  nbTracks: number
  tracks: DeezerTrack[]
}

export type DeezerArtist = {
  id: string
  name: string
  imageUrl: string | null
  fans?: number
}

export type DeezerRelatedArtist = {
  id: string
  name: string
  imageUrl: string | null
  fans?: number
  albums: DeezerAlbum[]
}

export type DeezerArtistDetails = {
  artist: DeezerArtist
  albums: DeezerAlbum[]
  relatedArtists: DeezerRelatedArtist[]
}

export class DeezerError extends Error {
  code: string

  constructor(message: string, code: string) {
    super(message)
    this.name = 'DeezerError'
    this.code = code
  }
}

async function request<T>(params: Record<string, string>): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api/deezer?${new URLSearchParams(params).toString()}`)
  } catch {
    throw new DeezerError('Tidak dapat terhubung ke layanan rekomendasi. Periksa koneksi internet Anda.', 'NETWORK')
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new DeezerError('Respons layanan rekomendasi tidak valid.', 'BAD_RESPONSE')
  }

  if (!response.ok) {
    const failure = body as { error?: string; message?: string }
    throw new DeezerError(
      failure.message || 'Layanan rekomendasi sedang bermasalah. Coba lagi.',
      failure.error || 'DEEZER_ERROR',
    )
  }

  return body as T
}

export async function getSimilarArtists(artist: string): Promise<SimilarArtist[]> {
  const data = await request<{ artists: SimilarArtist[] }>({ action: 'similar-artists', artist })
  return data.artists
}

export async function getArtistTopAlbums(artist: { id: string; name: string }): Promise<DeezerAlbum[]> {
  const data = await request<{ albums: DeezerAlbum[] }>({
    action: 'artist-albums',
    artistId: artist.id,
    artist: artist.name,
  })
  return data.albums
}

export async function getArtistTopAlbumsByName(artist: string): Promise<DeezerAlbum[]> {
  const data = await request<{ albums: DeezerAlbum[] }>({
    action: 'artist-albums',
    artist,
  })
  return data.albums
}

export async function getGenreTopAlbums(genre: string): Promise<DeezerAlbum[]> {
  const data = await request<{ albums: DeezerAlbum[] }>({ action: 'genre-albums', genre })
  return data.albums
}
export async function searchArtists(query: string): Promise<DeezerArtist[]> {
  const data = await request<{ artists: DeezerArtist[] }>({ action: 'search-artists', q: query })
  return data.artists
}

export async function getArtistDetails(artistId: string): Promise<DeezerArtistDetails> {
  return request<DeezerArtistDetails>({ action: 'artist-details', artistId })
}

export async function lookupAlbum(title: string, artist: string): Promise<DeezerAlbum> {
  const data = await request<{ album: DeezerAlbum }>({ action: 'album-lookup', title, artist })
  return data.album
}

export async function getAlbumDetails(albumId: string): Promise<DeezerAlbumDetails> {
  const data = await request<{ album: DeezerAlbumDetails }>({ action: 'album-details', albumId })
  return data.album
}

export async function getArtistInfo(artistId: string): Promise<DeezerArtist> {
  const data = await request<{ artist: DeezerArtist }>({ action: 'artist-info', artistId })
  return data.artist
}

export async function searchDeezerAlbums(query: string): Promise<DeezerAlbum[]> {
  const data = await request<{ albums: DeezerAlbum[] }>({ action: 'search-albums', q: query })
  return data.albums
}
