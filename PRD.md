# Side Two — PRD

> Your taste, one layer deeper.

## 1. Ringkasan
Side Two adalah web generator rekomendasi album: membaca selera musik pengguna dari Spotify, lalu merekomendasikan **satu album** per layar beserta alasannya. Ringan, mobile-first, tanpa distraksi.

## 2. Pengguna
- Pemilik proyek (Spotify Premium) — pengguna utama, dari HP Android (Samsung).
- Maksimal 5 pengguna tambahan lewat User Management di Spotify Developer Dashboard.
- Desktop didukung sebatas responsif.

## 3. Masalah
Mencari album baru yang cocok dengan selera sering membuat ragu di depan terlalu banyak pilihan. Side Two mempersempitnya menjadi satu album yang relevan, dengan alasan yang jelas.

## 4. Fitur Wajib + Kriteria Selesai

### Tahap 1 — Wajib
- [x] **Masuk dengan Spotify (PKCE)**
  - Kriteria: klik "Masuk dengan Spotify" -> setujui scope `user-top-read` -> kembali ke app dengan token tersimpan; jika token kedaluwarsa, otomatis di-refresh.
- [x] **Pilihan seed (dari apa rekomendasi dicari)**
  - Kriteria: pengguna bisa memakai artis teratas dari Spotify, atau memilih sendiri artis/album/genre yang sedang atau pernah didengar.
- [x] **Mode Sesuai Selera**
  - Kriteria: dari seed, ambil artis mirip (Deezer related artists) dan album populernya, cocokkan ke Spotify, tampilkan satu album.
- [x] **Mode Eksplorasi Genre**
  - Kriteria: pengguna memilih genre; tampilkan album populer dulu dari artis kurasi genre tersebut di Deezer, bukan langsung yang niche.
- [x] **Kartu album satu fokus**
  - Kriteria: menampilkan sampul, judul, artis, tahun, genre, dan **alasan rekomendasi** (contoh: "Karena Anda mendengarkan The Adams.").
- [x] **Aksi**: Buka di Spotify (link langsung ke album), Ganti Rekomendasi, Sudah Pernah Didengar, Simpan Album.

### Tahap 1.5 — PWA (mobile)
- [x] **Installable di HP**: manifest, ikon 192/512/maskable + apple-touch-icon, `display: standalone`, theme-color.
- [x] **Service worker**: app shell + font tersimpan untuk buka offline, fallback `/offline.html`; request `/api/*` tidak di-cache.
- [x] Tombol "Koleksi" persisten + shortcut `L`, preview "Dengarkan lagi" di bawah kartu album (permintaan pemilik proyek).

### Tahap 2
- [x] **Sudah Pernah Didengar** — album tidak muncul lagi (otomatis ditandai saat pengguna menekan "Buka di Spotify").
- [x] **Simpan Album** + halaman **Koleksi Tersimpan** (tombol bookmark bulat di topbar).
- [ ] **Suka / Tidak Suka** — dihapus dari UI pada penyederhanaan 30 Des 2026.

### Tahap 2.5 — Penyederhanaan UI (30 Des 2026, permintaan pemilik)
- [x] **Fokus ke fitur utama**: setelah masuk, Side Two langsung menampilkan satu album dari artis teratas (tanpa layar setup penuh tombol).
- [x] Aksi utama hanya **Buka di Spotify** (pill hitam) dan **Ganti album** (dock) + tombol bulat **Simpan** & **Koleksi** di topbar.
- [x] Seed & mode (Sesuai Selera / Eksplorasi Genre) dipindah ke bottom sheet **"Ubah selera"**; kondisi riwayat sedikit memakai pemilih genre.
- [x] Tombol "Sudah Didengar", "Suka", "Tidak Suka", "Muat ulang artis", "Dengarkan lagi", dan swipe dihapus dari UI.
- [x] Bahasa alasan dipersingkat: "Karena Anda mendengarkan {artis}." / "Karena Anda memilih genre {Genre}.".

### Tahap 2.6 — Penyempurnaan UX visual (30 Des 2026)
- [x] Pertahankan tema pastel dengan frame cover album kotak, wordmark vinyl kecil, dan hierarki editorial yang menempatkan cover serta aksi utama sebagai fokus.
- [x] Tambahkan transisi masuk singkat untuk pergantian album, respons hover koleksi, dan tata letak lebih ringkas pada layar pendek.
- [x] Hormati `prefers-reduced-motion`; tidak ada animasi autoplay.

### Tahap 2.7 — Perbaikan UX & PWA (30 Des 2026)
- [x] Spacing: konten utama center vertikal, jarak lead→tombol login, layout ringkas untuk layar pendek (iPhone SE), safe-area padding.
- [x] Font Plus Jakarta Sans di-self-host; ikon PWA baru (vinyl "SIDE TWO"), manifest lengkap (`id`, `display_override`, `screenshots`, theme color), halaman offline.
- [x] Flow: rekomendasi aktif + ID album yang sudah tampil tersimpan saat reload (agar Ganti tidak mengulang), tombol undo setelah Ganti, kondisi habis punya aksi "Ubah selera", Koleksi tanpa sesi punya tombol masuk, skeleton koleksi, error boundary.
- [x] Aksesibilitas: focus trap + restore focus di bottom sheet, `aria-live` untuk pergantian album, kontras teks sekunder dinaikkan.

### Tahap 3 (nanti)
- [ ] Album Hari Ini, Riwayat Genre, Bagikan Album.

## 5. Alur Pengguna
1. Buka web -> 2. Masuk dengan Spotify -> 3. App membaca artis teratas dan **langsung menampilkan satu album** + alasan -> 4. Buka di Spotify / Ganti album (simpan lewat tombol bookmark, Koleksi lewat ikon stack) -> 5. "Ubah selera" hanya bila ingin ganti artis/genre atau riwayat masih sedikit.

## 6. Logika Rekomendasi
1. `GET /me/top/artists` (scope `user-top-read`) -> artis teratas pengguna.
2. Genre album dari metadata genre Deezer.
3. **Sesuai Selera:** Deezer `search/artist` -> `artist/{id}/related` -> `artist/{id}/albums` (urut fans). Jika artis terkait atau albumnya kosong di Deezer, pakai album populer artis seed sendiri (fallback).
4. **Eksplorasi Genre:** genre pilihan pengguna -> daftar artis kurasi per genre -> album terpopuler tiap artis di Deezer (urut fans).
5. Cocokkan album di Spotify: `GET /search?type=album` (fuzzy match judul + artis, verifikasi hasil).
6. Buang single, album live/kompilasi/soundtrack, album yang sudah didengar, dan yang tidak disukai (hanya album studio).
7. Pilih satu secara acak; simpan alasan asal-usul rekomendasi.

## 7. Batasan Teknis
- **Jangan pakai** endpoint Spotify `recommendations`, `related-artists`, `audio-features`.
- Jangan andalkan field `genres` Spotify; genre dari Deezer.
- Spotify Personal tier: pemilik wajib Premium, maksimal 5 pengguna tambahan di User Management, ada kuota/rate limit.
- Login Authorization Code with PKCE; **tanpa Client Secret** di kode.
- Redirect URI: HTTPS domain deploy (Vercel) atau loopback `http://127.0.0.1:<port>/callback` (bukan `localhost`).
- Deezer API publik dipakai lewat proxy serverless (`api/deezer.ts` di Vercel / `netlify/functions/deezer.ts`) tanpa API key; tidak ada rahasia sumber rekomendasi yang dikirim ke browser.
- Cek dokumentasi resmi Spotify terbaru sebelum menulis kode (tier/endpoint bisa berubah).

## 8. Data & Penyimpanan
- Tanpa database. `localStorage` dengan kunci berversi: `side-two:v1` berisi `{ heard, saved, disliked, liked }` (array ID album Spotify).
- Token Spotify (access/refresh) disimpan di `localStorage` dan di-refresh otomatis.
- Tag/alasan rekomendasi ikut disimpan bersama kandidat agar tidak perlu memanggil ulang API.

## 9. Halaman
- `/` — Beranda/masuk + pilih seed & mode.
- `/callback` — Handler redirect OAuth Spotify.
- `/koleksi` — Koleksi Tersimpan.

## 10. Desain & Bahasa
- Mobile-first, pastel modern ala audio player (referensi Dribbble "Sonora"); frame cover kotak sebagai hero, logo vinyl kecil, tipografi hitam tebal, pill hitam, tombol bulat putih, kartu putih floating. Lihat `DESIGN.md`.
- Satu halaman = satu keputusan utama, tanpa katalog panjang.
- Teks antarmuka formal dan singkat; nama produk, tagline, dan judul album berbahasa Inggris/asalnya.
- Cantumkan atribusi data Spotify dan Deezer.

## 11. Stack Teknis
- Vite + React + TypeScript.
- Vercel (static + Vercel Function `api/deezer.ts` untuk proxy Deezer) sebagai target deploy utama; `netlify.toml` + `netlify/functions/deezer.ts` tetap tersedia.
- PWA: `public/manifest.webmanifest`, `public/sw.js`, ikon di `public/icons/`.
- Perintah: `npm.cmd run dev`, `npm.cmd run build`, `npm.cmd run lint`.

## 12. Strategi Tes
- Build + lint harus lolos.
- Tes manual alur inti: login -> top artists -> rekomendasi -> buka di Spotify -> tandai sudah didengar -> ganti rekomendasi (album yang sama tidak muncul lagi).
- Tes kondisi: riwayat sedikit -> pilih genre manual; sesi habis -> diminta masuk lagi; album tidak ketemu di Spotify -> cari kandidat lain.
- Tes PWA: install ke home screen, buka offline menampilkan app shell.

## 13. Asumsi & Pertanyaan Terbuka
- Seed menyertakan "lagi dengerin apa/album yang pernah didengar" agar tidak mulai dari kosong (dari diskusi).
- Eksplorasi genre menampilkan album populer dulu, baru bisa lebih niche.
- Menu "Suka" masuk Tahap 2, tetapi struktur data `liked` sudah disiapkan.
- Daftar genre untuk kondisi kosong: pakai genre Deezer yang dikurasi beserta artis populer per genre.
- Sumber rekomendasi: Deezer API publik (tanpa API key) menggantikan Last.fm karena pendaftaran akun Last.fm tidak dapat diakses; disetujui pemilik proyek (29 Des 2026).
- Tema visual final menunggu referensi desain dari pemilik proyek.
