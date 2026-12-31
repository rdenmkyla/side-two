# Side Two - DESIGN.md

## Arah
Total redesign v9: tema gelap "listening lounge" yang rapi dan mobile-first. Latar navy gelap `#0d1728`, kartu `#13233b`/`#1a2f4d`, teks krem `#f7f5f0`, aksen emas `#e3b866`, teks redup `#a3b4ca`, garis transparan krem. Font Nunito lokal (400-800). Tanpa emoji.

## Layout
- Mobile-first 360px tanpa geser samping; desktop di tengah maks 440px.
- **For You**: hero card gelap dengan cover 108px, 3 tombol aksi (Like/Queue/Add to Collection), pager Back/Next, dan strip Up Next horizontal; muat di 360x640 tanpa scroll vertikal.
- **Best**: daftar chart vertikal (peringkat emas, cover 54px, judul/artis/meta) dalam kartu, filter genre lewat bottom sheet + Confirm.
- **You**: kartu genre + kartu koleksi dengan tab emas Queue/Collection/Liked, tombol reset ghost.
- **Album**: header cover 120px di kiri + info di kanan, aksi, kartu metadata 2 kolom, tombol Spotify emas, kartu tracklist.
- **Onboarding**: chip genre dalam kotak scroll, tombol Confirm emas + Skip.
- **Confirm & sheet**: dialog/sheet gelap dengan aksen emas dan handle sheet.

## Gerak
- Boot screen animasi logo + progress bar emas; transisi tombol/chip/nav 150-260ms; entrance bertahap; sheet slide-up; dialog scale; hormati `prefers-reduced-motion`.

## PWA
- `theme_color` `#0d1728`; service worker `side-two-v32`; halaman offline gelap; network-first `catalog.json`, `schedule.json`, `best.json`.