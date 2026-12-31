# Side Two — DESIGN.md

## Arah
Simpel dan minimalis. Latar krem `#f7f5f0`, navy `#14233b`, biru `#27446b`, emas `#e3b866`, teks redup `#565f70`, garis `#dcd6c8`. Font Nunito lokal (400–800). Tanpa gradient, glassmorphism, atau emoji.

## Layout
- Mobile-first; muat di 360 x 640 tanpa gulir (`100dvh`, `overflow: hidden`); desktop tetap di tengah (maks 480px).
- **Beranda** urutan dari atas: logo + tanggal, filter Semua/Album/EP, cover besar 1:1, judul (maks 2 baris), artis, meta tahun · Album/EP · genre, satu kalimat alasan, tombol utama **Buka Spotify**, tombol kedua **Lewati**, lalu baris bawah berisi tombol panel **Riwayat 7 hari** dan ikon **Sebelumnya**.
- **Panel riwayat**: bottom sheet 7 hari terakhir berisi cover kecil, judul, artis, dan tanggal.
- **Offline/update banner** di atas; status loading skeleton, error dengan tombol Coba lagi, cover gagal dengan ikon fallback.

## Ukuran & jarak
- Ukuran teks: 28 judul, 20 subjudul, 16 isi, 14 keterangan.
- Jarak skala 4/8/12/16/24; tombol/area sentuh minimal 44px; radius kartu 16–20, tombol 12–14.
- Kontras teks minimal 4,5:1; cover selalu 1:1 dengan fallback ikon.

## Gerak
- Transisi 150–200ms, hormati `prefers-reduced-motion`; tombol mengecil saat ditekan; skeleton saat memuat.

## PWA
- `theme_color` `#f7f5f0`; manifest shortcut Beranda; service worker `side-two-v27`; halaman offline `public/offline.html`; `catalog.json` dan `schedule.json` network-first dengan cache cadangan.