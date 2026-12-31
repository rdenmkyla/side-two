# Side Two — DESIGN.md

## Arah
Simpel dan minimalis. Latar krem `#f7f5f0`, navy `#14233b`, biru `#27446b`, emas `#e3b866`, teks redup `#565f70`, garis `#dcd6c8`. Font Nunito lokal (400–800). Tanpa gradient, glassmorphism, atau emoji.

## Layout
- Mobile-first; lebar 360px tanpa geser samping; desktop tetap di tengah (maks 480px).
- **Navbar melayang**: pill putih fixed di bawah tengah, tiga item (Beranda, Cari, Koleksi), radius penuh, shadow lembut.
- **Beranda**: satu layar penuh `100dvh` tanpa scroll (`overflow: hidden`). Cover 1:1 menyesuaikan tinggi layar, judul (maks 2 baris), artis, meta tahun · Album/EP · genre, tombol Buka Spotify (utama), Aku sudah dengar + Ke Antrean, lalu Back + Skip.
- **Cari**: kotak cari album/EP/genre, daftar genre alfabetis (nama + jumlah + panah), tampilan genre berisi daftar album/EP.
- **Koleksi**: tab Antrean/Rak, kartu entri dengan cover kecil, catatan, aksi Ubah catatan/Bagikan, konfirmasi hapus inline.
- **Overlay**: Detail album & Catatan/Bagikan sebagai bottom sheet (radius atas 24px), sticky top bar, dukungan tombol kembali Android.

## Ukuran & jarak
- Ukuran teks: 28 judul, 20 subjudul, 16 isi, 14 keterangan.
- Jarak skala 4/8/12/16/24/32; tombol/area sentuh minimal 44px; radius kartu 16–20, tombol 12–14.
- Kontras teks minimal 4,5:1; cover selalu 1:1 dengan fallback ikon.

## Gerak
- Transisi 150–200ms, hormati `prefers-reduced-motion`; tombol mengecil saat ditekan; skeleton saat memuat; toast dengan Urungkan.

## PWA
- `theme_color` `#f7f5f0`; manifest tiga shortcut (Beranda, Cari, Koleksi); service worker `side-two-v26`; halaman offline `public/offline.html`; katalog di-cache.
