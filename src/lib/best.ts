import type { AlbumKind } from './catalog'

export type BestAlbum = {
  rank: number
  id: string
  deezerId: string | null
  title: string
  artist: string
  year: string | null
  kind: AlbumKind
  coverUrl: string | null
  genres: string[]
  nbTracks?: number | null
  duration?: number | null
  spotifyUrl?: string | null
}

export type BestData = {
  source: string
  albums: BestAlbum[]
}

let bestPromise: Promise<BestData> | null = null

export function loadBest(): Promise<BestData> {
  if (!bestPromise) {
    bestPromise = fetch('/best.json')
      .then(async (response) => {
        if (!response.ok) throw new Error('best-failed')
        const data = (await response.json()) as BestData
        if (!data || !Array.isArray(data.albums) || typeof data.source !== 'string') {
          throw new Error('best-invalid')
        }
        return data
      })
      .catch((error: unknown) => {
        bestPromise = null
        throw error
      })
  }
  return bestPromise
}