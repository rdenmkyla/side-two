# Side Two - DESIGN.md

## Arah
Simpel, hangat, profesional. Latar krem `#f7f5f0`, navy `#14233b`, biru `#27446b`, emas `#e3b866`, teks redup `#565f70`, garis `#dcd6c8`. Font Nunito lokal (400-800). Tanpa gradient, glassmorphism, atau emoji. Seluruh UI berbahasa Inggris.

## Layout
- Mobile-first 360px tanpa geser samping; desktop di tengah maks 480px.
- **For You**: muat di 360x640 tanpa gulir vertikal; kartu hero + 3 tombol aksi + strip Up Next horizontal.
- **Best**: heading, tombol filter genre, grid 2 kolom, tombol Show More.
- **You**: chip genre terpilih, tab Queue/Collection/Liked, daftar koleksi ringkas, tombol reset.
- **Album detail**: halaman penuh dengan tombol Back, cover, aksi, grid metadata, tombol Spotify, tracklist.
- **Confirm**: dialog konfirmasi untuk semua keputusan user.
- **Boot screen**: logo animasi + progress bar sebelum aplikasi siap.

## Ukuran & jarak
- Judul halaman 26px, judul hero 20px, judul detail 24px, isi 13-15px, keterangan 11-12px.
- Area sentuh minimal 44px; radius kartu 16-20, tombol 12-14.
- Kontras teks minimal 4,5:1; cover fallback ikon.

## Gerak
- Semua interaksi memakai transisi 150-280ms dengan easing halus; boot screen beranimasi; konten masuk bertahap; bottom sheet dan dialog slide/scale; tombol mengecil saat ditekan; hormati `prefers-reduced-motion`.

## PWA
- `theme_color` `#f7f5f0`; manifest bahasa Inggris; service worker `side-two-v29`; halaman offline `public/offline.html`; network-first `catalog.json`, `schedule.json`, `best.json`.