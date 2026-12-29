export type LibraryState = {
  heard: string[]
  saved: string[]
  disliked: string[]
  liked: string[]
}

const STORAGE_KEY = 'side-two:v1'

function pickIds(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string')
}

export function readLibrary(): LibraryState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { heard: [], saved: [], disliked: [], liked: [] }
    const parsed = JSON.parse(raw) as Partial<LibraryState>
    return {
      heard: pickIds(parsed.heard),
      saved: pickIds(parsed.saved),
      disliked: pickIds(parsed.disliked),
      liked: pickIds(parsed.liked),
    }
  } catch {
    return { heard: [], saved: [], disliked: [], liked: [] }
  }
}
