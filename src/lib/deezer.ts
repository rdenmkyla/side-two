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

export type SimilarArtistInfo = {
  id: string
  name: string
  imageUrl: string | null
  fans?: number
}

export type ArtistPageData = {
  artist: DeezerArtist
  topAlbum: DeezerAlbum | null
  albums: DeezerAlbum[]
  similar: SimilarArtistInfo[]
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
    throw new DeezerError('Kamu sedang offline. Sambungkan internet lalu coba lagi.', 'NETWORK')
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new DeezerError('Respons layanan tidak valid.', 'BAD_RESPONSE')
  }

  if (!response.ok) {
    const failure = body as { error?: string; message?: string }
    throw new DeezerError(
      failure.error === 'OFFLINE' ? 'Kamu sedang offline. Sambungkan internet lalu coba lagi.' : failure.message || 'Layanan sedang bermasalah. Coba lagi.',
      failure.error || 'DEEZER_ERROR',
    )
  }

  return body as T
}

export async function searchArtists(query: string): Promise<DeezerArtist[]> {
  const data = await request<{ artists: DeezerArtist[] }>({ action: 'search-artists', q: query })
  return data.artists
}

export async function getArtistPage(artistId: string): Promise<ArtistPageData> {
  return request<ArtistPageData>({ action: 'artist-page', artistId })
}

export async function lookupAlbum(title: string, artist: string): Promise<DeezerAlbum> {
  const data = await request<{ album: DeezerAlbum }>({ action: 'album-lookup', title, artist })
  return data.album
}

export async function getAlbumDetails(albumId: string): Promise<DeezerAlbumDetails> {
  const data = await request<{ album: DeezerAlbumDetails }>({ action: 'album-details', albumId })
  return data.album
}

export async function getImageDataUrl(url: string): Promise<string> {
  const data = await request<{ dataUrl: string }>({ action: 'image', url })
  return data.dataUrl
}
