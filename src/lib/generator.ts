import { dailyIndexForDate, dateKey, type CatalogData, type CatalogEntry } from './catalog'

export type AlbumFilter = 'all' | 'album' | 'ep'

export const FILTER_KEY = 'side-two:filter'

export function isAlbumFilter(value: unknown): value is AlbumFilter {
  return value === 'all' || value === 'album' || value === 'ep'
}

export function readFilter(): AlbumFilter {
  try {
    const raw = localStorage.getItem(FILTER_KEY)
    return isAlbumFilter(raw) ? raw : 'all'
  } catch {
    return 'all'
  }
}

export function writeFilter(filter: AlbumFilter): void {
  try {
    localStorage.setItem(FILTER_KEY, filter)
  } catch {
    // abaikan
  }
}

export function entriesForFilter(catalog: CatalogData, filter: AlbumFilter): CatalogEntry[] {
  if (filter === 'all') return catalog.albums
  return catalog.albums.filter((entry) => entry.kind === filter)
}

export function pickDailyEntry(
  catalog: CatalogData,
  date: Date,
  filter: AlbumFilter,
  schedule?: Record<string, string> | null,
): CatalogEntry | undefined {
  const pool = entriesForFilter(catalog, filter)
  if (pool.length === 0) return undefined
  const scheduledId = schedule?.[dateKey(date)]
  if (scheduledId) {
    const scheduled = catalog.albums.find((entry) => entry.id === scheduledId)
    if (scheduled && (filter === 'all' || scheduled.kind === filter)) return scheduled
  }
  return pool[dailyIndexForDate(pool.length, date)]
}

export function formatDurationLabel(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return ''
  const totalMinutes = Math.round(seconds / 60)
  if (totalMinutes < 60) return `${Math.max(1, totalMinutes)} menit`
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return minutes > 0 ? `${hours} jam ${minutes} menit` : `${hours} jam`
}

export function reasonForEntry(entry: CatalogEntry): string {
  const kindLabel = entry.kind === 'ep' ? 'EP' : 'Album'
  const genre = entry.genres[0]
  const base = genre ? `${kindLabel} ${genre}` : kindLabel
  const facts: string[] = []
  if (entry.year) facts.push(`rilis ${entry.year}`)
  if (typeof entry.nbTracks === 'number' && entry.nbTracks > 0) facts.push(`${entry.nbTracks} lagu`)
  if (typeof entry.duration === 'number' && entry.duration > 0) {
    const durationLabel = formatDurationLabel(entry.duration)
    if (durationLabel) facts.push(`durasi ${durationLabel}`)
  }
  if (facts.length === 0) return `${base} dari katalog Side Two.`
  return `${base} ${facts.join(', ')}.`
}

export function shiftDate(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

export function formatHistoryDate(date: Date, today: Date = new Date()): string {
  if (dateKey(date) === dateKey(today)) return 'Hari ini'
  const yesterday = shiftDate(today, -1)
  if (dateKey(date) === dateKey(yesterday)) return 'Kemarin'
  try {
    return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short' }).format(date)
  } catch {
    return dateKey(date)
  }
}