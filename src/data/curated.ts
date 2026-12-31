export type CuratedAlbum = { title: string; artist: string; reason: string }

// Rolling Stone 500 Greatest Albums of All Time (edisi 2023, peringkat 1–50).
// Sumber: https://www.rollingstone.com/music/music-lists/best-albums-of-all-time-1062063
// `reason` berisi satu fakta ringkas yang bisa dicek; daftar untuk dicek pemilik ada di DAFTAR_ALASAN.md.
// Rotasi harian berdasarkan tanggal lokal; pengguna mendapat album yang sama sepanjang hari.
export const CURATED_ALBUMS: CuratedAlbum[] = [
  { title: 'What\'s Going On', artist: 'Marvin Gaye', reason: 'Dirilis 1971 dan dinobatkan Rolling Stone sebagai album terbaik sepanjang masa pada 2020.' },
  { title: 'Pet Sounds', artist: 'The Beach Boys', reason: 'Dirilis 1966; Brian Wilson mengaransemennya dengan terinspirasi album Rubber Soul milik The Beatles.' },
  { title: 'Blue', artist: 'Joni Mitchell', reason: 'Dirilis 1971 oleh Reprise Records.' },
  { title: 'Songs in the Key of Life', artist: 'Stevie Wonder', reason: 'Dirilis 1976 sebagai album ganda dan menduduki puncak Billboard 200.' },
  { title: 'Abbey Road', artist: 'The Beatles', reason: 'Dirilis 1969 dan merupakan album terakhir yang direkam The Beatles.' },
  { title: 'Nevermind', artist: 'Nirvana', reason: 'Dirilis 1991 dan menduduki puncak Billboard 200 pada awal 1992.' },
  { title: 'Rumours', artist: 'Fleetwood Mac', reason: 'Dirilis 1977 dan memenangkan Grammy Album of the Year 1978.' },
  { title: 'Purple Rain', artist: 'Prince', reason: 'Dirilis 1984 sebagai soundtrack film dengan judul yang sama.' },
  { title: 'Blood on the Tracks', artist: 'Bob Dylan', reason: 'Dirilis 1975 oleh Columbia Records.' },
  { title: 'The Miseducation of Lauryn Hill', artist: 'Lauryn Hill', reason: 'Dirilis 1998 dan memenangkan lima Grammy, termasuk Album of the Year.' },
  { title: 'Revolver', artist: 'The Beatles', reason: 'Dirilis 1966 oleh Parlophone Records.' },
  { title: 'Thriller', artist: 'Michael Jackson', reason: 'Dirilis 1982 dan tercatat Guinness World Records sebagai album terlaris di dunia.' },
  { title: 'I Never Loved a Man the Way I Love You', artist: 'Aretha Franklin', reason: 'Dirilis 1967 sebagai album debut Aretha Franklin di Atlantic Records.' },
  { title: 'Exile on Main St.', artist: 'The Rolling Stones', reason: 'Dirilis 1972; sebagian besar direkam di Villa Nellcôte, Prancis selatan.' },
  { title: 'It Takes a Nation of Millions to Hold Us Back', artist: 'Public Enemy', reason: 'Dirilis 1988 oleh Def Jam Recordings.' },
  { title: 'London Calling', artist: 'The Clash', reason: 'Dirilis 1979; judulnya merujuk pada siaran radio BBC.' },
  { title: 'My Beautiful Dark Twisted Fantasy', artist: 'Kanye West', reason: 'Dirilis 2010 dan mendapat nilai 10 dari Pitchfork.' },
  { title: 'Highway 61 Revisited', artist: 'Bob Dylan', reason: 'Dirilis 1965 dan dibuka dengan lagu Like a Rolling Stone.' },
  { title: 'To Pimp a Butterfly', artist: 'Kendrick Lamar', reason: 'Dirilis 2015 dan memenangkan Grammy untuk Album Rap Terbaik.' },
  { title: 'Kid A', artist: 'Radiohead', reason: 'Dirilis 2000 dan menjadi album pertama Radiohead yang debut di nomor 1 Billboard 200.' },
  { title: 'Born to Run', artist: 'Bruce Springsteen', reason: 'Dirilis 1975; pada Oktober 1975 Springsteen tampil di sampul TIME dan Newsweek.' },
  { title: 'Ready to Die', artist: 'The Notorious B.I.G.', reason: 'Dirilis 1994 sebagai album debut The Notorious B.I.G.' },
  { title: 'The Velvet Underground & Nico', artist: 'The Velvet Underground', reason: 'Dirilis 1967 dengan sampul karya Andy Warhol berupa pisang.' },
  { title: 'Sgt. Pepper\'s Lonely Hearts Club Band', artist: 'The Beatles', reason: 'Dirilis 1967 dan memenangkan Grammy Album of the Year 1968.' },
  { title: 'Tapestry', artist: 'Carole King', reason: 'Dirilis 1971 dan memenangkan Grammy Album of the Year 1972.' },
  { title: 'Horses', artist: 'Patti Smith', reason: 'Dirilis 1975 sebagai album debut Patti Smith.' },
  { title: 'Enter the Wu-Tang (36 Chambers)', artist: 'Wu-Tang Clan', reason: 'Dirilis 1993 sebagai album debut Wu-Tang Clan.' },
  { title: 'Voodoo', artist: 'D\'Angelo', reason: 'Dirilis 2000 dan memenangkan Grammy Album R&B Terbaik 2001.' },
  { title: 'The Beatles (White Album)', artist: 'The Beatles', reason: 'Dirilis 1968 sebagai album ganda dengan judul resmi The Beatles.' },
  { title: 'Are You Experienced', artist: 'The Jimi Hendrix Experience', reason: 'Dirilis 1967 sebagai album debut The Jimi Hendrix Experience.' },
  { title: 'Kind of Blue', artist: 'Miles Davis', reason: 'Dirilis 1959 dan dikenal sebagai album jazz terlaris sepanjang sejarah.' },
  { title: 'Lemonade', artist: 'Beyoncé', reason: 'Dirilis 2016 dan memenangkan Grammy Album Urban Contemporary Terbaik 2017.' },
  { title: 'Back to Black', artist: 'Amy Winehouse', reason: 'Dirilis 2006 dan memenangkan lima Grammy pada 2008.' },
  { title: 'Innervisions', artist: 'Stevie Wonder', reason: 'Dirilis 1973 dan memenangkan Grammy Album of the Year 1974.' },
  { title: 'Rubber Soul', artist: 'The Beatles', reason: 'Dirilis 1965 dan menginspirasi Brian Wilson menulis Pet Sounds.' },
  { title: 'Off the Wall', artist: 'Michael Jackson', reason: 'Dirilis 1979 sebagai album solo kelima Michael Jackson.' },
  { title: 'The Chronic', artist: 'Dr. Dre', reason: 'Dirilis 1992 sebagai album debut Dr. Dre di Death Row Records.' },
  { title: 'Blonde on Blonde', artist: 'Bob Dylan', reason: 'Dirilis 1966 dan dikenal sebagai salah satu album rock ganda pertama.' },
  { title: 'Remain in Light', artist: 'Talking Heads', reason: 'Dirilis 1980 oleh Talking Heads dan diproduseri Brian Eno.' },
  { title: 'The Rise and Fall of Ziggy Stardust and the Spiders from Mars', artist: 'David Bowie', reason: 'Dirilis 1972 dan memperkenalkan alter ego David Bowie, Ziggy Stardust.' },
  { title: 'Let It Bleed', artist: 'The Rolling Stones', reason: 'Dirilis 1969 dan merupakan album terakhir The Rolling Stones bersama Brian Jones.' },
  { title: 'OK Computer', artist: 'Radiohead', reason: 'Dirilis 1997 dan memenangkan Grammy Best Alternative Music Album 1998.' },
  { title: 'The Low End Theory', artist: 'A Tribe Called Quest', reason: 'Dirilis 1991 dan menampilkan bassis Ron Carter di lagu Verses from the Abstract.' },
  { title: 'Illmatic', artist: 'Nas', reason: 'Dirilis 1994 sebagai album debut Nas.' },
  { title: 'Sign o\' the Times', artist: 'Prince', reason: 'Dirilis 1987 sebagai album ganda Prince.' },
  { title: 'Graceland', artist: 'Paul Simon', reason: 'Dirilis 1986 dan memenangkan Grammy Album of the Year 1987.' },
  { title: 'Ramones', artist: 'Ramones', reason: 'Dirilis 1976 sebagai album debut Ramones.' },
  { title: 'Exodus', artist: 'Bob Marley & The Wailers', reason: 'Dirilis 1977 oleh Bob Marley & The Wailers setelah Marley pindah ke London.' },
  { title: 'Aquemini', artist: 'OutKast', reason: 'Dirilis 1998 oleh OutKast dan mendapat nilai 5 mic dari majalah The Source.' },
  { title: 'The Blueprint', artist: 'Jay-Z', reason: 'Dirilis 2001 oleh Jay-Z dan menduduki puncak Billboard 200.' },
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
