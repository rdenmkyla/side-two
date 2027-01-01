import test from 'node:test'
import assert from 'node:assert/strict'
import {
  isLiveTitle,
  isSoundtrackTitle,
  studioOnly,
  filterAlbumsByGenres,
  directSpotifyUrl,
} from '../src/lib/albums.ts'

test('isLiveTitle detects live/non-studio titles', () => {
  const live = [
    '101 (Live)',
    'Live at Wembley',
    'MTV Unplugged',
    'MTV Unplugged in New York',
    'Quarantième: Live à Paris',
    'En Vivo',
    'Caetano e Bethânia Ao Vivo',
    'Acoustic Sessions',
    'The BBC Sessions',
    'Alive 1997',
    "It's Alive",
    'Blues Alive',
  ]
  for (const title of live) assert.equal(isLiveTitle(title), true, title)
})

test('isLiveTitle keeps genuine studio titles', () => {
  const studio = [
    'Live Through This',
    'Where You Live',
    '100 Reasons To Live',
    'Long Live Mexico',
    'LONG LIVE LOVE',
    'LIVE.LOVE.A$AP',
    'What A Time To Be Alive',
    'Computer Controlled Acoustic Instruments pt2 EP',
  ]
  for (const title of studio) assert.equal(isLiveTitle(title), false, title)
})

test('isSoundtrackTitle detects soundtrack/OST/score titles', () => {
  const soundtracks = [
    'A Star Is Born Soundtrack',
    '1917 (Original Motion Picture Soundtrack)',
    'Secret OST',
    'Black Panther (Original Score)',
    'Inception (Music from the Motion Picture)',
    'Hamilton (Original Broadway Cast Recording)',
    '6 Underground (Music From the Netflix Film)',
  ]
  for (const title of soundtracks) assert.equal(isSoundtrackTitle(title), true, title)
  for (const title of ['Almost Free', 'Live Through This', 'Where You Live']) {
    assert.equal(isSoundtrackTitle(title), false, title)
  }
})

test('studioOnly removes live and soundtrack albums but keeps studio EPs', () => {
  const albums = [
    { title: 'Studio Album', artist: 'A', kind: 'album' },
    { title: 'Studio EP', artist: 'B', kind: 'ep' },
    { title: 'Live at Wembley', artist: 'C', kind: 'album' },
    { title: 'Original Motion Picture Soundtrack', artist: 'D', kind: 'album' },
  ]
  const kept = studioOnly(albums)
  assert.deepEqual(kept.map((a) => a.title), ['Studio Album', 'Studio EP'])
})

test('filterAlbumsByGenres matches selected genres', () => {
  const albums = [
    { title: 'A', genres: ['Rock'] },
    { title: 'B', genres: ['Jazz'] },
  ]
  assert.deepEqual(filterAlbumsByGenres(albums, []), albums)
  assert.deepEqual(filterAlbumsByGenres(albums, ['Rock']).map((a) => a.title), ['A'])
})

test('directSpotifyUrl accepts only album URLs', () => {
  assert.equal(
    directSpotifyUrl('https://open.spotify.com/intl-id/album/4aawyAB9vmqN3uQ7FjRGTy?si=abc'),
    'https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy',
  )
  assert.equal(directSpotifyUrl('https://open.spotify.com/search/foo'), null)
  assert.equal(directSpotifyUrl('not a url'), null)
})
