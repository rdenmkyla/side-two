export type LibraryState = {
  heard: string[]
  saved: string[]
  disliked: string[]
  liked: string[]
}

const STORAGE_KEY = 'side-two:v1'

function emptyLibrary(): LibraryState {
  return { heard: [], saved: [], disliked: [], liked: [] }
}

function pickIds(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && item.length > 0)
}

export function readLibrary(): LibraryState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyLibrary()
    const parsed = JSON.parse(raw) as Partial<LibraryState>
    return {
      heard: pickIds(parsed.heard),
      saved: pickIds(parsed.saved),
      disliked: pickIds(parsed.disliked),
      liked: pickIds(parsed.liked),
    }
  } catch {
    return emptyLibrary()
  }
}

function writeLibrary(state: LibraryState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Penyimpanan lokal tidak tersedia; perubahan tetap berlaku selama sesi.
  }
}

function addId(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids : [...ids, id]
}

function removeId(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((item) => item !== id) : ids
}

function commit(next: LibraryState): LibraryState {
  writeLibrary(next)
  return next
}

export function toggleSaved(id: string): LibraryState {
  const library = readLibrary()
  const saved = library.saved.includes(id)
    ? removeId(library.saved, id)
    : [id, ...library.saved.filter((item) => item !== id)]
  return commit({ ...library, saved })
}

export function toggleHeard(id: string): LibraryState {
  const library = readLibrary()
  const heard = library.heard.includes(id) ? removeId(library.heard, id) : addId(library.heard, id)
  return commit({ ...library, heard })
}

export function toggleLiked(id: string): LibraryState {
  const library = readLibrary()
  if (library.liked.includes(id)) {
    return commit({ ...library, liked: removeId(library.liked, id) })
  }
  return commit({
    ...library,
    liked: addId(library.liked, id),
    disliked: removeId(library.disliked, id),
  })
}

export function toggleDisliked(id: string): LibraryState {
  const library = readLibrary()
  if (library.disliked.includes(id)) {
    return commit({ ...library, disliked: removeId(library.disliked, id) })
  }
  return commit({
    ...library,
    disliked: addId(library.disliked, id),
    liked: removeId(library.liked, id),
  })
}