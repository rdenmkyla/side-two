export type SimilarArtist = {
  name: string
  match: number
}

export type LastfmAlbum = {
  title: string
  artist: string
}

export type LastfmTag = {
  name: string
  count: number
}

export class LastfmError extends Error {
  code: string

  constructor(message: string, code: string) {
    super(message)
    this.name = 'LastfmError'
    this.code = code
  }
}

async function request<T>(params: Record<string, string>): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api/lastfm?${new URLSearchParams(params).toString()}`)
  } catch {
    throw new LastfmError('Tidak dapat terhubung ke layanan rekomendasi. Periksa koneksi internet Anda.', 'NETWORK')
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new LastfmError('Respons layanan rekomendasi tidak valid.', 'BAD_RESPONSE')
  }

  if (!response.ok) {
    const failure = body as { error?: string; message?: string }
    throw new LastfmError(
      failure.message || 'Layanan rekomendasi sedang bermasalah. Coba lagi.',
      failure.error || 'LASTFM_ERROR',
    )
  }

  return body as T
}

export async function getSimilarArtists(artist: string): Promise<SimilarArtist[]> {
  const data = await request<{ artists: SimilarArtist[] }>({ action: 'similar-artists', artist })
  return data.artists
}

export async function getArtistTopAlbums(artist: string): Promise<LastfmAlbum[]> {
  const data = await request<{ albums: LastfmAlbum[] }>({ action: 'artist-albums', artist })
  return data.albums
}

export async function getArtistTopTags(artist: string): Promise<LastfmTag[]> {
  const data = await request<{ tags: LastfmTag[] }>({ action: 'artist-tags', artist })
  return data.tags
}

export async function getGenreTopAlbums(tag: string): Promise<LastfmAlbum[]> {
  const data = await request<{ albums: LastfmAlbum[] }>({ action: 'tag-albums', tag })
  return data.albums
}
