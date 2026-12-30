export type CuratedAlbum = { title: string; artist: string }

// Daftar kurasi Album of the Day. Satu album dipakai untuk semua pengguna,
// rotasi harian berdasarkan tanggal lokal. Tambah/ubah entri di sini.
export const CURATED_ALBUMS: CuratedAlbum[] = [
  { title: 'Random Access Memories', artist: 'Daft Punk' },
  { title: 'To Pimp a Butterfly', artist: 'Kendrick Lamar' },
  { title: 'In Rainbows', artist: 'Radiohead' },
  { title: 'Blonde', artist: 'Frank Ocean' },
  { title: 'Rumours', artist: 'Fleetwood Mac' },
  { title: 'The Dark Side of the Moon', artist: 'Pink Floyd' },
  { title: 'Abbey Road', artist: 'The Beatles' },
  { title: 'Blue', artist: 'Joni Mitchell' },
  { title: 'Songs in the Key of Life', artist: 'Stevie Wonder' },
  { title: 'The Miseducation of Lauryn Hill', artist: 'Lauryn Hill' },
  { title: 'Voodoo', artist: "D'Angelo" },
  { title: 'Discovery', artist: 'Daft Punk' },
  { title: 'Homogenic', artist: 'Björk' },
  { title: 'Is This It', artist: 'The Strokes' },
  { title: 'Funeral', artist: 'Arcade Fire' },
  { title: 'Melodrama', artist: 'Lorde' },
  { title: 'Punisher', artist: 'Phoebe Bridgers' },
  { title: 'GUTS', artist: 'Olivia Rodrigo' },
  { title: 'SOS', artist: 'SZA' },
  { title: 'After Hours', artist: 'The Weeknd' },
  { title: 'Currents', artist: 'Tame Impala' },
  { title: 'Loveless', artist: 'My Bloody Valentine' },
  { title: 'Selected Ambient Works 85-92', artist: 'Aphex Twin' },
  { title: 'The Low End Theory', artist: 'A Tribe Called Quest' },
  { title: 'Illmatic', artist: 'Nas' },
  { title: 'Back to Black', artist: 'Amy Winehouse' },
  { title: 'IGOR', artist: 'Tyler, The Creator' },
  { title: 'Pink Moon', artist: 'Nick Drake' },
  { title: 'Grace', artist: 'Jeff Buckley' },
  { title: 'Tapestry', artist: 'Carole King' },
  { title: 'Pet Sounds', artist: 'The Beach Boys' },
  { title: 'Highway 61 Revisited', artist: 'Bob Dylan' },
  { title: 'Hounds of Love', artist: 'Kate Bush' },
  { title: 'Aja', artist: 'Steely Dan' },
  { title: 'The Velvet Underground & Nico', artist: 'The Velvet Underground' },
  { title: 'Unknown Pleasures', artist: 'Joy Division' },
  { title: 'Disintegration', artist: 'The Cure' },
  { title: 'Violator', artist: 'Depeche Mode' },
  { title: 'For Emma, Forever Ago', artist: 'Bon Iver' },
  { title: 'Titanic Rising', artist: 'Weyes Blood' },
  { title: 'Dragon New Warm Mountain I Believe in You', artist: 'Big Thief' },
  { title: 'Heaven or Las Vegas', artist: 'Cocteau Twins' },
  { title: 'Since I Left You', artist: 'The Avalanches' },
  { title: 'Endtroducing.....', artist: 'DJ Shadow' },
  { title: 'Donuts', artist: 'J Dilla' },
  { title: 'Madvillainy', artist: 'Madvillain' },
  { title: 'good kid, m.A.A.d city', artist: 'Kendrick Lamar' },
  { title: 'Channel Orange', artist: 'Frank Ocean' },
  { title: 'Alexandria', artist: 'Reality Club' },
  { title: 'Mantra Mantra', artist: 'Kunto Aji' },
  { title: 'Efek Rumah Kaca', artist: 'Efek Rumah Kaca' },
  { title: 'Bintang di Surga', artist: 'Peterpan' },
  { title: 'Gajah', artist: 'Tulus' },
  { title: 'Sialnya, Hidup Harus Tetap Berjalan', artist: 'Bernadya' },
  { title: 'Membangun & Menghancurkan', artist: 'Feast' },
  { title: 'Menari dengan Bayangan', artist: 'Hindia' },
  { title: 'Telisik', artist: 'Danilla' },
  { title: 'Taifun', artist: 'Barasuara' },
  { title: 'Dunia Batas', artist: 'Payung Teduh' },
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
