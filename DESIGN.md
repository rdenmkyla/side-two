# DESIGN: Side Two

## Arah & Kesan
Bersih, tenang, mobile-first: satu album besar sebagai fokus utama per layar, aksi jelas, sudut membulat lembut, aksen emas untuk hal penting. Terasa seperti aplikasi koleksi musik pribadi, bukan dashboard.

## Referensi
- [Spotify](https://open.spotify.com) album page: fokus cover + satu tombol utama untuk membuka pemutar; kita ambil hierarki cover dan tombol Open in Spotify, buang dense navigation.
- [Bandcamp](https://bandcamp.com) album page: cover-led editorial dan tipografi jelas; kita ambil penekanan cover dan info singkat, buang layout desktop multi-kolom.
- [Letterboxd](https://letterboxd.com) diary/collection: tab want/listened dan daftar personal; kita ambil pola koleksi dua tab, buang rating bintang/sosial.

## Signature
- Kartu For You: cover persegi besar di tengah tanpa shadow, judul/artis/tahun/genre, tombol utama Open in Spotify + Previous dan Shuffle ikon di samping (Previous di kiri Shuffle), lalu baris kecil Save & Listened.

## Font
- Nunito (lokal, weight 400-800) karena punya karakter bulat hangat dan sesuai identitas awal; satu keluarga saja.
- Skala tetap: 10.5, 12, 13.5, 15, 18, 22, 26, 28px; body 15px; line-height 1.35-1.45.

## Warna
- Background: `#f7f5f0`
- Surface: `#ffffff` / `#f1ece2`
- Text: `#14233b`
- Muted: `#565f70`
- Border: `#dcd6c8` / `#b9b09c`
- Accent/primary: navy `#14233b` untuk aksi utama, emas `#e3b866` untuk tombol Add album/aksen/fokus, biru `#27446b` untuk link/artis.
- Danger: `#b42318`
- Kontras teks utama >= 4.5:1; fokus keyboard outline 2px `#14233b`.

## Spacing
- Jarak layar seragam 16px (`--gap`) untuk padding halaman, gap antar blok, dan tombol; jarak mikro internal tetap 4-8px.

## Radius & Shadow
- Radius tombol seragam `14px` (`--radius`) untuk semua tombol, ikon, chip, tab, input; kartu 16-20, sheet 24, badge kecil.
- Shadow: `card` halus (0 1px 2px), `nav` (0 6px 18px), `panel` (sheet 0 -8px 24px). Tidak semua elemen diberi shadow.

## Layout
- Mobile-first, lebar konten maks 440px di tengah; breakpoint 560px (sheet jadi center) dan 768px.
- For You muat di 360x640 tanpa scroll di semua tinggi layar: topbar 44px (logo kiri, Genre kanan atas), cover `min(70vw, calc(100dvh - 405px), 310px)` tanpa shadow, info judul/artis/tahun/genre, baris utama 50px (Open in Spotify + Previous 50px + Shuffle 50px) berjarak 10px, jarak ke baris kecil 12px, baris kecil Save/Listened 44px berjarak 10px, bottom nav 60px; route Today memakai `no-scroll` + `.today` `overflow: hidden`.
- Notifikasi update: pill navy di atas (fixed) dengan ikon, teks Update available, tombol emas Reload, dan tombol tutup 44px.
- Collection: halaman bisa di-scroll vertikal (document scroll) dengan bottom nav tetap fixed; header judul Collection + tombol ⋯ dan + (44px); baris cari + Genre; tabs; kartu satu baris (cover 56px, judul, artis · tahun, Spotify, ⋯). For You memakai `body.no-scroll` sehingga tidak bisa di-scroll.

## Ikon
- Satu keluarga SVG inline (stroke 2, round cap/join, viewBox 24), ukuran 13-18px; tanpa emoji.

## Komponen
- Tombol: primary (navy), secondary (putih border), accent (emas untuk Add album), ikon; semua radius 14px; tinggi >= 44px.
- Chip genre: radius 14px; aktif navy/putih; All genres mengosongkan pilihan; kotak cari di atas; terpilih tampil paling depan; daftar & perilaku sama untuk For You dan Collection.
- Tabs: segmented cream radius 18/14; aktif navy.
- Sheet: bottom sheet radius 24 atas, handle, body scroll, footer Cancel/Confirm; menu ⋯ berisi daftar aksi.
- Kartu koleksi: satu baris cover 56px, info, tombol Spotify, tombol ⋯ (Move/Remove di sheet Options).
- Toast Undo: pill navy di atas bottom nav.
- Update banner: pill navy di atas dengan tombol emas Reload + dismiss.
- Boot screen: overlay cream penuh dengan logo Side Two, tagline, dan progress bar emas; fade keluar setelah data siap.
- Confirm sheet: bottom sheet dengan pesan keputusan + footer Cancel/Confirm; aksi destruktif memakai tombol danger merah.

## Konten
- Semua teks UI English: For You, Collection, Genre, All genres, Search genres, Open in Spotify, Shuffle, Save, Listened, Previous, Want to listen, Add album, Options, Move to ..., Remove, Export, Import, Undo, Cancel, Apply, Update available, Reload.

## Larangan & Pengecualian
- Tanpa gradient, glassmorphism, emoji, font default tanpa alasan, shadow berlebihan, atau radius acak.
- Pengecualian disengaja: background cream `#f7f5f0` dipertahankan karena identitas awal dan permintaan eksplisit pengguna; bottom nav memakai pill dengan border tipis (bukan glassmorphism).