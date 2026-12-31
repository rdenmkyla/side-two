# Side Two - DESIGN.md

## Arah
Sederhana, tenang, dan fokus pada satu album. Tema terang: latar `#f7f5f0`, teks `#14233b`, biru `#27446b`, emas `#e3b866`, teks redup `#565f70`, garis `#dcd6c8`. Font Nunito lokal (400-800). Bahasa Indonesia. Tanpa emoji.

## Layout
- Mobile-first; konten di tengah (maks 420px), muat 360x640 tanpa scroll.
- Topbar: logo Side Two di kiri, tanggal hari ini di kanan.
- Konten utama vertikal di tengah: cover besar persegi (hingga 300px, menyesuaikan tinggi layar), label kecil `ALBUM HARI INI`, judul maksimal 2 baris, artis, lalu tahun dan genre.
- Dua tombol penuh: **Buka Spotify** (navy penuh, teks putih) dan **Acak lagi** (putih, garis tepi).
- Status loading memakai skeleton, error memakai kartu dengan tombol Coba lagi, offline memakai banner kecil di bawah.

## Gerak
- Transisi halus 150-320ms: halaman masuk, cover fade-in, tombol mengecil saat ditekan, skeleton pulse. Hormati `prefers-reduced-motion`.

## PWA
- `theme_color` `#f7f5f0`; manifest bahasa Indonesia; service worker `side-two-v33`; halaman offline terang.