import { pickAlbumMatch, type SpotifySearchAlbum } from './match'
import { searchAlbums } from './spotifyApi'
import { hasStoredSession } from './spotifyAuth'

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

export type DeezerLikeAlbum = {
  id?: string
  title: string
  artist: string
  genre?: string | null
  kind?: AlbumKind
  coverUrl?: string | null
  year?: string | null
  releaseDate?: string | null
}

function normalizeKind(kind: string | undefined): AlbumKind {
  return kind === 'ep' ? 'ep' : 'album'
}

export function deezerToCatalog(album: DeezerLikeAlbum): CatalogAlbum {
  const artist = album.artist.trim()
  const kind = normalizeKind(album.kind)
  return {
    id: `dz:${album.id ?? `${artist.toLowerCase().replace(/[^a-z0-9]+/g, '')}:${album.title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '')}:${kind}`}`,
    deezerId: album.id ? String(album.id) : null,
    title: album.title.trim(),
    artists: artist ? [artist] : [],
    year: album.year ?? null,
    genre: album.genre ?? null,
    kind,
    coverUrl: album.coverUrl ?? null,
    spotifyUrl: null,
    spotifyId: null,
    releaseDate: album.releaseDate ?? null,
  }
}

function spotifySearchUrl(album: CatalogAlbum): string {
  const query = [album.title, album.artists[0]].filter(Boolean).join(' ')
  return `https://open.spotify.com/search/${encodeURIComponent(query)}`
}

export function withSearchLink(album: CatalogAlbum): CatalogAlbum {
  if (album.spotifyUrl) return album
  return { ...album, spotifyUrl: spotifySearchUrl(album) }
}

function spotifyToCatalog(item: SpotifySearchAlbum, fallback: DeezerLikeAlbum): CatalogAlbum {
  return {
    id: `sp:${item.id}`,
    deezerId: fallback.id ? String(fallback.id) : null,
    title: item.name,
    artists: (item.artists ?? []).map((artist) => artist.name),
    year: item.release_date ? item.release_date.slice(0, 4) : fallback.year ?? null,
    genre: fallback.genre ?? null,
    kind: fallback.kind ?? 'album',
    coverUrl: item.images?.[0]?.url ?? fallback.coverUrl ?? null,
    spotifyUrl: item.external_urls?.spotify ?? `https://open.spotify.com/album/${item.id}`,
    spotifyId: item.id,
    releaseDate: item.release_date ?? fallback.releaseDate ?? null,
  }
}

function quoteSafe(value: string): string {
  return value.replace(/"/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100)
}

export async function matchToSpotify(album: DeezerLikeAlbum): Promise<CatalogAlbum | null> {
  if (!hasStoredSession()) return null
  const title = album.title.trim()
  const artist = album.artist.trim()
  if (!title || !artist) return null
  try {
    const strict = await searchAlbums(`album:"${quoteSafe(title)}" artist:"${quoteSafe(artist)}"`)
    let match = pickAlbumMatch(title, artist, strict)
    if (!match) {
      const broad = await searchAlbums(`${quoteSafe(title)} ${quoteSafe(artist)}`)
      match = pickAlbumMatch(title, artist, broad)
    }
    if (!match) return null
    return spotifyToCatalog(match, album)
  } catch {
    return null
  }
}
