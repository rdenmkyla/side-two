# Side Two - DESIGN.md

## Arah
Light theme bersih: latar `#f7f5f0`, teks `#14233b`, aksen `#e3b866`, biru `#27446b`, redup `#565f70`, garis `#dcd6c8`. Font Nunito lokal. Tanpa gradient/glassmorphism. Semua UI text dan tanggal English.

## Layout
- Mobile-first 360px, desktop di tengah maks 440px.
- **Bottom nav** dua item: Today, Collection (pill putih, target 48px).
- **Today**: toolbar Genre + Previous di atas cover; cover besar menyesuaikan tinggi layar tanpa mendorong tombol utama keluar layar di 360x640; judul, artis, meta tahun/Album-EP/genre; tombol utama Open in Spotify (50px); baris 3 tombol Shuffle/Save/Listened (44px+).
- **Collection**: judul + Add album, search bar, toolbar Genre/Export/Import, tab Want to listen/Listened, kartu album dengan cover 56px, info, tombol Spotify, aksi Find similar/Move/Remove; empty state per tab dan saat pencarian kosong.
- **Bottom sheet** untuk Genre, Add album, Find similar; **Undo toast** untuk aksi koleksi.
- State: loading skeleton, error dengan Try Again, empty, offline banner, cover fallback ikon.

## Gerak
- Transisi 150-300ms (rise, fade, sheet-up, toast-in), tombol mengecil saat ditekan, hormati `prefers-reduced-motion`.

## PWA
- `theme_color` `#f7f5f0`; manifest English; service worker `side-two-v37`; offline page English.