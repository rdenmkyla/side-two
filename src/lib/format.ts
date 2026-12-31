import type { AlbumKind } from './library'

export function albumMeta(album: { year: string | null; kind: AlbumKind; genres: string[] }): string {
  return [album.year, album.kind === 'ep' ? 'EP' : 'Album', album.genres.slice(0, 2).join(', ')]
    .filter(Boolean)
    .join(' \u00b7 ')
}

export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return 'Not available'
  const totalMinutes = Math.round(seconds / 60)
  if (totalMinutes < 60) return `${Math.max(1, totalMinutes)} min`
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return minutes > 0 ? `${hours} hr ${minutes} min` : `${hours} hr`
}

export function formatTrackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--'
  const minutes = Math.floor(seconds / 60)
  const rest = Math.floor(seconds % 60)
  return `${minutes}:${String(rest).padStart(2, '0')}`
}

export function formatReleaseDate(value: string | null | undefined, fallbackYear?: string | null): string {
  if (value) {
    const date = new Date(`${value}T00:00:00`)
    if (!Number.isNaN(date.getTime())) {
      try {
        return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).format(date)
      } catch {
        return value
      }
    }
  }
  return fallbackYear || 'Not available'
}

export function formatToday(date: Date): string {
  try {
    return new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(date)
  } catch {
    return ''
  }
}