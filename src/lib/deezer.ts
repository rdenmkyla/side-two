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
      failure.error === 'OFFLINE'
        ? 'Kamu sedang offline. Sambungkan internet lalu coba lagi.'
        : failure.message || 'Layanan sedang bermasalah. Coba lagi.',
      failure.error || 'DEEZER_ERROR',
    )
  }

  return body as T
}

export async function getAlbumDetails(albumId: string): Promise<DeezerAlbumDetails> {
  const data = await request<{ album: DeezerAlbumDetails }>({ action: 'album-details', albumId })
  return data.album
}

export async function getImageDataUrl(url: string): Promise<string> {
  const data = await request<{ dataUrl: string }>({ action: 'image', url })
  return data.dataUrl
}
