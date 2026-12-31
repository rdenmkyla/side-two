# DESIGN: Side Two

## Arah & Kesan
Bersih, tenang, mobile-first: satu album besar sebagai fokus utama per layar, aksi jelas, sudut membulat lembut, aksen emas untuk hal penting. Terasa seperti aplikasi koleksi musik pribadi, bukan dashboard.

## Referensi
- [Spotify](https://open.spotify.com) album page: fokus cover + satu tombol utama untuk membuka pemutar; kita ambil hierarki cover dan tombol Open in Spotify, buang dense navigation.
- [Bandcamp](https://bandcamp.com) album page: cover-led editorial dan tipografi jelas; kita ambil penekanan cover dan info singkat, buang layout desktop multi-kolom.
- [Letterboxd](https://letterboxd.com) diary/collection: tab want/listened dan daftar personal; kita ambil pola koleksi dua tab, buang rating bintang/sosial.

## Signature
- Kartu For You: cover persegi besar di tengah tanpa shadow dan tanpa dekorasi latar, garis aksen emas tipis di bawah judul, tanpa tanggal, tombol emas/navy, dan baris aksi 4 tombol ikon+label (Previous, Shuffle, Save, Listened).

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
- Skala 4px: 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 32; jarak antar grup terkait lebih rapat.

## Radius & Shadow
- Radius: 10 (chip kecil), 12-14 (tombol/input), 16-22 (kartu/sheet), 999 (pill).
- Shadow: `card` halus (0 1px 2px), `nav` (0 6px 18px), `panel` (sheet 0 -8px 24px). Tidak semua elemen diberi shadow.

## Layout
- Mobile-first, lebar konten maks 440px di tengah; breakpoint 560px (sheet jadi center) dan 768px.
- For You muat di 360x640 tanpa scroll di semua tinggi layar: topbar 44px (logo kiri, Genre kanan atas), cover `min(70vw, calc(100dvh - 398px), 310px)` tanpa shadow, garis aksen emas di bawah judul, tombol utama 50px, jarak tombol utama ke baris aksi 12px, aksi sekunder 56px dengan gap 8px, bottom nav 60px (label For You & Collection); `.today` memakai `overflow: hidden` (tidak bisa di-scroll/digeser).
- Notifikasi update: pill navy di atas (fixed) dengan ikon, teks Update available, tombol emas Reload, dan tombol tutup 44px.
- Collection: scroll vertikal, header + search + toolbar + tab + kartu list.

## Ikon
- Satu keluarga SVG inline (stroke 2, round cap/join, viewBox 24), ukuran 13-18px; tanpa emoji.

## Komponen
- Tombol: primary (navy), secondary (putih border), accent (emas untuk Add album), ghost (reset); state default/hover/active/disabled; tinggi >= 44px.
- Chip genre: pill 44px; aktif navy/putih; All genres mengosongkan pilihan.
- Tabs: segmented cream; aktif navy atau emas tergantung konteks.
- Sheet: bottom sheet radius 24 atas, handle, body scroll, footer Cancel/Confirm.
- Kartu koleksi: cover 56px, info, tombol Spotify, baris aksi dua kolom seimbang: Move to ... dan Remove.
- Toast Undo: pill navy di atas bottom nav.
- Update banner: pill navy di atas dengan tombol emas Reload + dismiss.

## Konten
- Semua teks UI English: For You, Collection, Genre, All genres, Open in Spotify, Shuffle, Save, Listened, Previous, Want to listen, Add album, Move to ..., Export, Import, Undo, Cancel, Apply, Update available, Reload.

## Larangan & Pengecualian
- Tanpa gradient, glassmorphism, emoji, font default tanpa alasan, shadow berlebihan, atau radius acak.
- Pengecualian disengaja: background cream `#f7f5f0` dipertahankan karena identitas awal dan permintaan eksplisit pengguna; bottom nav memakai pill dengan border tipis (bukan glassmorphism).