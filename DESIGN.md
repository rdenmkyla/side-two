# Side Two — DESIGN.md

## Arah
Simpel, hangat, dan editorial. Latar krem `#f7f5f0`, navy `#14233b`, biru `#27446b`, emas `#e3b866`, teks redup `#565f70`, garis `#dcd6c8`. Font Nunito lokal (400-800). Tanpa gradient, glassmorphism, atau emoji.

## Layout
- Mobile-first; lebar 360px tanpa geser samping; desktop di tengah (maks 480px). Halaman bisa digulir dengan nyaman.
- **Navigasi bawah**: pill putih fixed dengan tiga tab: Untukmu, Terbaik, Selera.
- **Untukmu**: header logo + tanggal, judul, daftar kartu rekomendasi (cover kiri, info + alasan, tombol Suka/Tidak/Sembunyi), bisa buka bottom sheet detail album.
- **Terbaik**: grid 2 kolom cover persegi dengan badge peringkat `#N`, judul 2 baris, artis 1 baris.
- **Selera & onboarding**: chip genre/artis minimal 44px, kolom cari artis/genre, daftar album disukai, tombol reset.
- **Overlay detail album**: bottom sheet radius atas 24px, cover, peringkat terbaik bila ada, info, alasan, Buka Spotify, Suka/Tidak suka.

## Ukuran & jarak
- Ukuran teks: 28 judul halaman, 24 judul sheet, 18 subjudul, 16 isi, 13-14 keterangan.
- Jarak skala 4/8/12/16/24; tombol/area sentuh minimal 44px; radius kartu 14-18, tombol 12-14.
- Kontras teks minimal 4,5:1; cover 1:1 dengan fallback ikon.

## Gerak
- Transisi 150-200ms, hormati `prefers-reduced-motion`; tombol mengecil saat ditekan; skeleton saat memuat.

## PWA
- `theme_color` `#f7f5f0`; manifest mulai di `/`; service worker `side-two-v28`; halaman offline `public/offline.html`; network-first untuk `catalog.json`, `schedule.json`, dan `best.json` dengan cache cadangan.