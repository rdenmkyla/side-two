export type CuratedAlbum = { title: string; artist: string }

// Album of the Day — Rolling Stone 500 Greatest Albums of All Time (edisi 2023, peringkat 1–50).
// Sumber: https://www.rollingstone.com/music/music-lists/best-albums-of-all-time-1062063
// Rotasi harian berdasarkan tanggal lokal; semua pengguna mendapat album yang sama.
export const CURATED_ALBUMS: CuratedAlbum[] = [
  { title: "What's Going On", artist: 'Marvin Gaye' },
  { title: 'Pet Sounds', artist: 'The Beach Boys' },
  { title: 'Blue', artist: 'Joni Mitchell' },
  { title: 'Songs in the Key of Life', artist: 'Stevie Wonder' },
  { title: 'Abbey Road', artist: 'The Beatles' },
  { title: 'Nevermind', artist: 'Nirvana' },
  { title: 'Rumours', artist: 'Fleetwood Mac' },
  { title: 'Purple Rain', artist: 'Prince' },
  { title: 'Blood on the Tracks', artist: 'Bob Dylan' },
  { title: 'The Miseducation of Lauryn Hill', artist: 'Lauryn Hill' },
  { title: 'Revolver', artist: 'The Beatles' },
  { title: 'Thriller', artist: 'Michael Jackson' },
  { title: 'I Never Loved a Man the Way I Love You', artist: 'Aretha Franklin' },
  { title: 'Exile on Main St.', artist: 'The Rolling Stones' },
  { title: 'It Takes a Nation of Millions to Hold Us Back', artist: 'Public Enemy' },
  { title: 'London Calling', artist: 'The Clash' },
  { title: 'My Beautiful Dark Twisted Fantasy', artist: 'Kanye West' },
  { title: 'Highway 61 Revisited', artist: 'Bob Dylan' },
  { title: 'To Pimp a Butterfly', artist: 'Kendrick Lamar' },
  { title: 'Kid A', artist: 'Radiohead' },
  { title: 'Born to Run', artist: 'Bruce Springsteen' },
  { title: 'Ready to Die', artist: 'The Notorious B.I.G.' },
  { title: 'The Velvet Underground & Nico', artist: 'The Velvet Underground' },
  { title: "Sgt. Pepper's Lonely Hearts Club Band", artist: 'The Beatles' },
  { title: 'Tapestry', artist: 'Carole King' },
  { title: 'Horses', artist: 'Patti Smith' },
  { title: 'Enter the Wu-Tang (36 Chambers)', artist: 'Wu-Tang Clan' },
  { title: 'Voodoo', artist: "D'Angelo" },
  { title: 'The Beatles (White Album)', artist: 'The Beatles' },
  { title: 'Are You Experienced', artist: 'The Jimi Hendrix Experience' },
  { title: 'Kind of Blue', artist: 'Miles Davis' },
  { title: 'Lemonade', artist: 'Beyoncé' },
  { title: 'Back to Black', artist: 'Amy Winehouse' },
  { title: 'Innervisions', artist: 'Stevie Wonder' },
  { title: 'Rubber Soul', artist: 'The Beatles' },
  { title: 'Off the Wall', artist: 'Michael Jackson' },
  { title: 'The Chronic', artist: 'Dr. Dre' },
  { title: 'Blonde on Blonde', artist: 'Bob Dylan' },
  { title: 'Remain in Light', artist: 'Talking Heads' },
  { title: 'The Rise and Fall of Ziggy Stardust and the Spiders from Mars', artist: 'David Bowie' },
  { title: 'Let It Bleed', artist: 'The Rolling Stones' },
  { title: 'OK Computer', artist: 'Radiohead' },
  { title: 'The Low End Theory', artist: 'A Tribe Called Quest' },
  { title: 'Illmatic', artist: 'Nas' },
  { title: "Sign o' the Times", artist: 'Prince' },
  { title: 'Graceland', artist: 'Paul Simon' },
  { title: 'Ramones', artist: 'Ramones' },
  { title: 'Exodus', artist: 'Bob Marley & The Wailers' },
  { title: 'Aquemini', artist: 'OutKast' },
  { title: 'The Blueprint', artist: 'Jay-Z' },
]

export function curatedIndexForDate(date: Date = new Date()): number {
  const dayNumber = Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000,
  )
  return ((dayNumber % CURATED_ALBUMS.length) + CURATED_ALBUMS.length) % CURATED_ALBUMS.length
}

export function curatedAlbumAt(offset = 0, date: Date = new Date()): CuratedAlbum {
  const index = (curatedIndexForDate(date) + offset) % CURATED_ALBUMS.length
  return CURATED_ALBUMS[(index + CURATED_ALBUMS.length) % CURATED_ALBUMS.length]
}
