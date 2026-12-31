import type { SpotifySearchAlbum } from './match'

export type SpotifyAlbum = {
  id: string
  title: string
  artists: string[]
  year: string | null
  coverUrl: string | null
  spotifyUrl: string
  genre: string | null
}
import { AuthError, clearToken, getAccessToken } from './spotifyAuth'

export type SpotifyArtist = {
  id: string
  name: string
  images: { url: string; width: number | null; height: number | null }[]
  external_urls: { spotify: string }
}

type TopArtistsResponse = {
  items: SpotifyArtist[]
}

type SearchResponse = {
  albums?: { items?: SpotifySearchAlbum[] }
}

type AlbumsResponse = {
  albums?: (SpotifySearchAlbum | null)[]
}

type AlbumDetailResponse = {
  id: string
  name: string
  release_date?: string
  artists?: { name: string }[]
  images?: { url: string }[]
  external_urls?: { spotify?: string }
  tracks?: { items?: { name: string; duration_ms: number }[] }
}

async function spotifyGet<T>(path: string): Promise<T> {
  const token = await getAccessToken()
  if (!token) {
    throw new AuthError('Silakan masuk dengan Spotify terlebih dahulu.', 'NOT_LOGGED_IN')
  }

  let response: Response
  try {
    response = await fetch(`https://api.spotify.com/v1${path}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  } catch {
    throw new AuthError('Tidak dapat terhubung ke Spotify. Periksa koneksi internet Anda.', 'TOKEN_FAILED')
  }

  if (response.status === 401) {
    clearToken()
    throw new AuthError('Sesi berakhir. Silakan masuk kembali.', 'SESSION_EXPIRED')
  }
  if (response.status === 403) {
    throw new AuthError(
      'Akun ini belum terdaftar di User Management Spotify Developer Dashboard. Tambahkan email akun Anda terlebih dahulu.',
      'FORBIDDEN',
    )
  }
  if (response.status === 429) {
    throw new AuthError('Terlalu banyak permintaan ke Spotify. Tunggu sebentar lalu coba lagi.', 'TOKEN_FAILED')
  }
  if (!response.ok) {
    throw new AuthError('Gagal membaca data Spotify. Coba lagi.', 'TOKEN_FAILED')
  }

  return (await response.json()) as T
}

export async function getTopArtists(limit = 10, timeRange: 'short_term' | 'medium_term' | 'long_term' = 'medium_term'): Promise<SpotifyArtist[]> {
  const data = await spotifyGet<TopArtistsResponse>(`/me/top/artists?time_range=${timeRange}&limit=${limit}`)
  return data.items ?? []
}

export type SpotifyTrack = {
  name: string
  artists: { name: string }[]
}

type TopTracksResponse = { items: SpotifyTrack[] }

export async function getTopTracks(limit = 10, timeRange: 'short_term' | 'medium_term' | 'long_term' = 'medium_term'): Promise<SpotifyTrack[]> {
  const data = await spotifyGet<TopTracksResponse>(`/me/top/tracks?time_range=${timeRange}&limit=${limit}`)
  return data.items ?? []
}

export async function searchAlbums(query: string): Promise<SpotifySearchAlbum[]> {
  const params = new URLSearchParams({ q: query.slice(0, 250), type: 'album', limit: '10' })
  const data = await spotifyGet<SearchResponse>(`/search?${params.toString()}`)
  return data.albums?.items ?? []
}

export async function getAlbums(ids: string[]): Promise<SpotifyAlbum[]> {
  if (ids.length === 0) return []
  const byId = new Map<string, SpotifyAlbum>()

  for (let index = 0; index < ids.length; index += 20) {
    const chunk = ids.slice(index, index + 20)
    const params = new URLSearchParams({ ids: chunk.join(',') })
    const data = await spotifyGet<AlbumsResponse>(`/albums?${params.toString()}`)
    for (const item of data.albums ?? []) {
      if (!item || !item.id) continue
      byId.set(item.id, {
        id: item.id,
        title: item.name,
        artists: (item.artists ?? []).map((artist) => artist.name),
        year: item.release_date ? item.release_date.slice(0, 4) : null,
        coverUrl: item.images?.[0]?.url ?? null,
        spotifyUrl: item.external_urls?.spotify ?? `https://open.spotify.com/album/${item.id}`,
        genre: null,
      })
    }
  }

  return ids.map((id) => byId.get(id)).filter((album): album is SpotifyAlbum => Boolean(album))
}
export type SpotifyAlbumDetails = {
  id: string
  title: string
  artists: string[]
  releaseDate: string | null
  coverUrl: string | null
  spotifyUrl: string
  duration: number
  tracks: { title: string; duration: number }[]
}

export async function getSpotifyAlbumDetails(albumId: string): Promise<SpotifyAlbumDetails> {
  const data = await spotifyGet<AlbumDetailResponse>(`/albums/${encodeURIComponent(albumId)}`)
  const tracks = (data.tracks?.items ?? []).map((item) => ({
    title: item.name,
    duration: Math.round((item.duration_ms || 0) / 1000),
  }))
  return {
    id: data.id,
    title: data.name,
    artists: (data.artists ?? []).map((artist) => artist.name),
    releaseDate: data.release_date ?? null,
    coverUrl: data.images?.[0]?.url ?? null,
    spotifyUrl: data.external_urls?.spotify ?? `https://open.spotify.com/album/${data.id}`,
    duration: tracks.reduce((total, track) => total + track.duration, 0),
    tracks,
  }
}
