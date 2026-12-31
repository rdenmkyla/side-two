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

export async function getAlbumDetails(albumId: string): Promise<DeezerAlbumDetails> {
  let response: Response
  try {
    response = await fetch(`/api/deezer?${new URLSearchParams({ action: 'album-details', albumId }).toString()}`)
  } catch {
    throw new Error('You are offline. Connect to the internet and try again.')
  }
  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new Error('Invalid response from the service.')
  }
  if (!response.ok) {
    const failure = body as { message?: string }
    throw new Error(failure.message || 'The service is unavailable. Please try again.')
  }
  const album = (body as { album?: DeezerAlbumDetails }).album
  if (!album) throw new Error('Album details are unavailable.')
  return album
}