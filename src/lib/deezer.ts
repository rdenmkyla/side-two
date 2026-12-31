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
  label: string | null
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

export async function getAlbumDetails(albumId: string): Promise<DeezerAlbumDetails> {
  let response: Response
  try {
    response = await fetch(`/api/deezer?${new URLSearchParams({ action: 'album-details', albumId }).toString()}`)
  } catch {
    throw new DeezerError('You are offline. Connect to the internet and try again.', 'NETWORK')
  }
  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new DeezerError('Invalid response from the service.', 'BAD_RESPONSE')
  }
  if (!response.ok) {
    const failure = body as { error?: string; message?: string }
    throw new DeezerError(failure.message || 'The service is unavailable. Please try again.', failure.error || 'DEEZER_ERROR')
  }
  const album = (body as { album?: DeezerAlbumDetails }).album
  if (!album) throw new DeezerError('Album details are unavailable.', 'BAD_RESPONSE')
  return album
}