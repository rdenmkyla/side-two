import type { SpotifySearchAlbum } from './match'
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

export async function getTopArtists(limit = 10): Promise<SpotifyArtist[]> {
  const data = await spotifyGet<TopArtistsResponse>(`/me/top/artists?time_range=medium_term&limit=${limit}`)
  return data.items ?? []
}

export async function searchAlbums(query: string): Promise<SpotifySearchAlbum[]> {
  const params = new URLSearchParams({ q: query.slice(0, 250), type: 'album', limit: '10' })
  const data = await spotifyGet<SearchResponse>(`/search?${params.toString()}`)
  return data.albums?.items ?? []
}
