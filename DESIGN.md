# Side Two — DESIGN.md (v2)

> Pedoman visual. Arah: ceria dan rapi, profesional-minimalis.

## 1. Warna & latar
- Latar `#f7f5f0`; permukaan `#ffffff`; navy `#14233b`; biru `#27446b`; emas `#e3b866`; teks redup `#565f70`; garis `#dcd6c8`.
- Tanpa gradient, glassmorphism, atau emoji. Logo `public/logo.svg`.

## 2. Tipografi
- Judul tebal membulat: **Nunito 800**, disimpan lokal di `public/fonts/` (fallback system sans).
- Ukuran: 28 judul, 20 subjudul, 16 isi, 14 keterangan.
- Bahasa Indonesia, pendek, pakai "kamu".

## 3. Jarak & bentuk
- Skala jarak hanya 4, 8, 12, 16, 24, 32 px.
- Kartu radius 20px; tombol radius 12–14px dengan bayangan bawah 4px; area sentuh minimal 44px.
- Lebar 360px tanpa geser samping; cover selalu 1:1 dengan gambar cadangan.
- Satu tombol utama per layar, ditempatkan di bawah agar terjangkau jempol.
- Kontras teks minimal 4,5:1.

## 4. Komponen
- **Navbar**: tiga item (Hari ini, Cari, Koleksi); item aktif navy lembut. Tiap ketukan langsung membuka halaman utama tab (subhalaman di-reset). Navbar tetap di atas keyboard (`interactive-widget=resizes-content`).
- **Tombol**: primer navy teks putih dengan bayangan bawah 4px dan efek tekan; sekunder putih bergaris; area sentuh ≥44px. Satu gaya ikon garis (stroke 2px).
- **Kartu album**: radius 20px, border tipis, bayangan halus, cover 1:1.
- **Catatan**: pilihan Suka / Biasa / Tidak, input satu kalimat maks 140 karakter, tombol "Simpan ke rak"; boleh dilewati.
- **Koleksi**: tab Antrean & Rak; hapus dengan konfirmasi di dalam halaman; ekspor/impor JSON.
- **Kartu bagikan**: kanvas 1080x1920 (cover, judul, artis, catatan, logo), pratinjau, tombol Simpan gambar / Bagikan.

## 5. Gerak & respons
- Animasi 150–250 ms; hormati `prefers-reduced-motion`.
- Tombol berubah saat ditekan; skeleton saat memuat tanpa lompatan layout.
- Toast setelah simpan, termasuk aksi "Urungkan".
- Kosong/error/offline punya tampilan jelas; error memakai bahasa biasa + "Coba lagi".

## 6. PWA
- `theme_color` `#f7f5f0`; manifest dengan tiga pintasan (Hari ini, Cari, Koleksi); service worker `side-two-v25`; halaman offline `public/offline.html`.
- Aman dari area notch dan navigasi; keyboard tidak menutup input; buka pertama cepat.
