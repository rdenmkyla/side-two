import test from 'node:test'
import assert from 'node:assert/strict'

const store = new Map()
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
  clear: () => store.clear(),
}

const {
  parseImport,
  mergeCollection,
  serializeCollection,
  readStudioOnly,
  writeStudioOnly,
  readOpenHistory,
  addOpenHistory,
  OPEN_HISTORY_KEY,
  STUDIO_ONLY_KEY,
} = await import('../src/lib/collection.ts')

const album = (id, title, artist = 'Artist') => ({
  id,
  title,
  artist,
  year: '2020',
  kind: 'album',
  coverUrl: null,
  genres: ['Rock'],
  spotifyUrl: null,
  yearSource: 'catalog',
  yearUncertain: false,
})

test('studio-only setting defaults ON and persists false', () => {
  store.clear()
  assert.equal(readStudioOnly(), true)
  writeStudioOnly(false)
  assert.equal(store.get(STUDIO_ONLY_KEY), 'false')
  assert.equal(readStudioOnly(), false)
  writeStudioOnly(true)
  assert.equal(readStudioOnly(), true)
})

test('open history adds newest first, dedupes by album, and caps at 100', () => {
  store.clear()
  assert.deepEqual(readOpenHistory(), [])

  const first = addOpenHistory(album('1', 'One'))
  const second = addOpenHistory(album('2', 'Two'), first)
  assert.deepEqual(second.map((a) => a.id), ['2', '1'])

  const repeated = addOpenHistory(album('1', 'One'), second)
  assert.deepEqual(repeated.map((a) => a.id), ['1', '2'])

  for (let i = 0; i < 105; i += 1) addOpenHistory(album(String(i), 'Album ' + i))
  const persisted = readOpenHistory()
  assert.equal(persisted.length, 100)
  assert.equal(JSON.parse(store.get(OPEN_HISTORY_KEY)).length, 100)
})

test('parseImport validates JSON shape and version', () => {
  assert.equal(parseImport('not json').ok, false)
  assert.equal(parseImport(JSON.stringify({ version: 2 })).ok, false)
  assert.equal(parseImport(JSON.stringify({ version: 1, want: 'x', listened: [] })).ok, false)

  const exported = serializeCollection({ version: 1, want: [album('1', 'One')], listened: [] })
  const parsed = parseImport(exported)
  assert.equal(parsed.ok, true)
  if (parsed.ok) assert.equal(parsed.state.want.length, 1)
})

test('mergeCollection adds new albums and skips duplicates', () => {
  const current = { version: 1, want: [album('1', 'One')], listened: [] }
  const incoming = {
    version: 1,
    want: [album('1', 'One'), album('2', 'Two')],
    listened: [album('3', 'Three')],
  }
  const result = mergeCollection(current, incoming)
  assert.equal(result.added, 2)
  assert.equal(result.skipped, 1)
  assert.deepEqual(result.state.want.map((a) => a.id), ['1', '2'])
  assert.deepEqual(result.state.listened.map((a) => a.id), ['3'])
})
