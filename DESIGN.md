# Side Two - DESIGN.md

## Arah
Bersih, padat, profesional, berbahasa Inggris. Latar krem `#f7f5f0`, navy `#14233b`, biru `#27446b`, emas `#e3b866`, teks redup `#565f70`, garis `#dcd6c8`. Font Nunito lokal (400-800). Tanpa gradient, glassmorphism, atau emoji.

## Layout
- Mobile-first 360px tanpa geser samping; desktop di tengah maks 440px.
- **For You**: tanpa scroll vertikal di 360x640; cover hero 96px, 3 tombol aksi, pager Back/Next, strip Up Next horizontal dengan cover 88px.
- **Best**: grid 3 kolom, filter genre, tombol Show More.
- **You**: chip genre terpilih, tab Queue/Collection/Liked, baris koleksi ringkas, tombol reset.
- **Album**: halaman penuh, cover 136px, grid metadata 2 kolom, tombol Spotify, tracklist.
- **Confirm**: dialog ringkas untuk semua keputusan.
- **Boot screen**: logo animasi + progress bar.

## Ukuran & gerak
- Judul halaman 22px, judul hero 16px, judul album 19px, isi 11-13.5px.
- Area sentuh utama minimal 42-44px; chip 36px; radius kartu 12-16, tombol 10-12.
- Transisi 150-280ms, animasi boot, entrance bertahap, sheet/dialog slide-scale, tombol mengecil saat ditekan; hormati `prefers-reduced-motion`.

## PWA
- `theme_color` `#f7f5f0`; service worker `side-two-v31`; halaman offline `public/offline.html`.