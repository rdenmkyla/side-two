export type SpotifySearchArtist = {
  id: string
  name: string
}

export type SpotifySearchAlbum = {
  id: string
  name: string
  album_type: 'album' | 'single' | 'compilation'
  release_date: string
  images: { url: string; width: number | null; height: number | null }[]
  external_urls: { spotify: string }
  artists: SpotifySearchArtist[]
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

export function compact(value: string): string {
  return value.replace(/\s+/g, '')
}

export function normalizeTitle(value: string): string {
  const withoutBrackets = value.replace(/[([{].*?[)\]}]/g, ' ')
  const withoutEdition = withoutBrackets
    .replace(/\s[-–—]\s*(remaster(ed)?|deluxe|bonus|single|ep)\b.*$/i, ' ')
    .replace(/\b(deluxe|remaster(ed)?|expanded|anniversary|bonus track|edition)\b.*$/i, ' ')
  return normalizeText(withoutEdition) || normalizeText(value)
}

export function normalizeArtist(value: string): string {
  return normalizeText(value).replace(/^the /, '')
}

const LIVE_TITLE_PATTERN =
  /(?:[[(][^)\]]*\blive\b[^)\]]*[)\]]|\bunplugged\b|\blivestream\b|\blive\s*stream\b|\blive\s*[-–—:/]\s*|\blive\s+(?:at|from|in|on|after|acoustic|session|sessions|performance|concert|show|broadcast|recording|recordings|album|versions?)\b|\b(?:live|alive)\s+(?:19|20)\d{2}\b|\b(?:in concert|en concert|en vivo|ao vivo|live album|live session|live sessions|live recording|live recordings|concert recording|tour edition|bbc sessions?|peel sessions?)\b|\blive[\s.!]*$)/i

const NON_STUDIO_TITLE_PATTERN =
  /\b(greatest hits|best of|the essential|essentials|anthology|retrospective|rarities|b-sides|definitive collection|ultimate collection|singles collection|hits collection|superhits|collections?|hits|singles|dj mix|remixes|original soundtrack|soundtrack|motion picture|tv series)\b/i

export function isStudioAlbumTitle(title: string): boolean {
  const value = title.trim()
  if (!value) return false
  return !LIVE_TITLE_PATTERN.test(value) && !NON_STUDIO_TITLE_PATTERN.test(value)
}
function containsPhrase(haystack: string, needle: string): boolean {
  if (needle.length < 4 || haystack.length < needle.length) return false
  return ` ${haystack} `.includes(` ${needle} `)
}

export function titlesMatch(a: string, b: string): boolean {
  if (!a || !b) return false
  if (a === b) return true
  if (compact(a) === compact(b)) return true
  return containsPhrase(a, b) || containsPhrase(b, a)
}

export function artistsMatch(a: string, b: string): boolean {
  if (!a || !b) return false
  if (a === b) return true
  if (compact(a) === compact(b)) return true
  return containsPhrase(a, b) || containsPhrase(b, a)
}

function scoreMatch(targetTitle: string, targetArtist: string, item: SpotifySearchAlbum): number {
  const itemTitle = normalizeTitle(item.name)
  const itemArtist = normalizeArtist(item.artists[0]?.name ?? '')
  let score = 2
  if (itemTitle === targetTitle) score += 6
  else if (compact(itemTitle) === compact(targetTitle)) score += 5
  if (itemArtist === targetArtist) score += 4
  else if (compact(itemArtist) === compact(targetArtist)) score += 3
  else score += 1
  return score
}

export function pickAlbumMatch(
  title: string,
  artist: string,
  items: SpotifySearchAlbum[],
): SpotifySearchAlbum | null {
  const targetTitle = normalizeTitle(title)
  const targetArtist = normalizeArtist(artist)
  if (!targetTitle || !targetArtist) return null

  let best: SpotifySearchAlbum | null = null
  let bestScore = -1

  for (const item of items) {
    if (!item || item.album_type !== 'album' || !item.id) continue
    if (!isStudioAlbumTitle(item.name)) continue
    if (!item.external_urls?.spotify) continue
    const artistNames = (item.artists ?? []).map((entry) => normalizeArtist(entry.name))
    if (!artistNames.some((name) => artistsMatch(targetArtist, name))) continue
    if (!titlesMatch(targetTitle, normalizeTitle(item.name))) continue
    const score = scoreMatch(targetTitle, targetArtist, item)
    if (score > bestScore) {
      best = item
      bestScore = score
    }
  }

  return best
}
