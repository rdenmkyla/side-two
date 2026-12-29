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

export async function getTopArtists(limit = 10): Promise<SpotifyArtist[]> {
  const token = await getAccessToken()
  if (!token) {
    throw new AuthError('Silakan masuk dengan Spotify terlebih dahulu.', 'NOT_LOGGED_IN')
  }

  let res: Response
  try {
    res = await fetch(`https://api.spotify.com/v1/me/top/artists?time_range=medium_term&limit=${limit}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  } catch {
    throw new AuthError('Tidak dapat terhubung ke Spotify. Periksa koneksi internet Anda.', 'TOKEN_FAILED')
  }

  if (res.status === 401) {
    clearToken()
    throw new AuthError('Sesi berakhir. Silakan masuk kembali.', 'SESSION_EXPIRED')
  }
  if (res.status === 403) {
    throw new AuthError(
      'Akun ini belum terdaftar di User Management Spotify Developer Dashboard. Tambahkan email akun Anda terlebih dahulu.',
      'FORBIDDEN',
    )
  }
  if (res.status === 429) {
    throw new AuthError('Terlalu banyak permintaan ke Spotify. Tunggu sebentar lalu coba lagi.', 'TOKEN_FAILED')
  }
  if (!res.ok) {
    throw new AuthError('Gagal membaca data Spotify. Coba lagi.', 'TOKEN_FAILED')
  }

  const data = (await res.json()) as TopArtistsResponse
  return data.items
}
