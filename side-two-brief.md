# Side Two: Brief Proyek untuk AI Developer

**Tagline:** *Your taste, one layer deeper.*

## 1. Ringkasan
Side Two adalah web generator rekomendasi album. Aplikasi membaca artis yang sering didengar pengguna di Spotify, lalu merekomendasikan satu album yang sesuai selera. Pengguna juga dapat mengeksplorasi genre baru.

**Makna nama:** pengguna sudah mengenal lapisan pertama (album yang pernah didengar). "Side Two" adalah langkah berikutnya, yaitu menjelajahi album baru.

## 2. Konteks
- Proyek kecil, dikerjakan sendiri dengan cara vibecoding.
- Dipakai sendiri terlebih dahulu, di HP Android (Samsung).
- Akun Spotify Premium tersedia. Hosting: Netlify.
- Prioritas utama: genre yang sering didengar. Eksplorasi genre bersifat pilihan.

## 3. Fitur

### Tahap 1 (wajib)
1. **Masuk dengan Spotify**
2. **Rekomendasi Album:** sampul, judul, artis, tahun, genre
3. **Mode Rekomendasi:** "Sesuai Selera" (bawaan) dan "Eksplorasi Genre"
4. **Alasan Rekomendasi:** contoh, "Direkomendasikan karena Anda mendengarkan The Adams."
5. **Buka di Spotify**
6. **Ganti Rekomendasi**

### Tahap 2
7. **Sudah Pernah Didengarkan:** album tidak muncul lagi
8. **Simpan Album** dan halaman **Koleksi Tersimpan**
9. **Suka / Tidak Suka:** memengaruhi rekomendasi berikutnya

### Tahap 3 (nanti)
10. Album Hari Ini
11. Riwayat Genre
12. Bagikan Album

## 4. Alur Pengguna
1. Pengguna membuka web.
2. Pengguna masuk dengan Spotify.
3. Aplikasi membaca artis yang sering didengar.
4. Pengguna memilih mode.
5. Aplikasi menampilkan satu album beserta alasannya.
6. Pengguna memilih: Buka di Spotify, Simpan Album, Sudah Pernah Didengarkan, atau Ganti Rekomendasi.

## 5. Logika Rekomendasi
1. Ambil artis teratas dari Spotify: `GET /me/top/artists` (scope `user-top-read`).
2. Ambil genre tiap artis dari Last.fm: `artist.getTopTags`.
3. **Sesuai Selera:** cari artis mirip (`artist.getSimilar`), lalu ambil albumnya (`artist.getTopAlbums`).
4. **Eksplorasi Genre:** pilih tag yang berdekatan tetapi jarang muncul pada profil pengguna, lalu ambil `tag.getTopAlbums`.
5. Cocokkan album di Spotify melalui `GET /search?type=album`.
6. Buang single, album yang sudah didengar, dan album yang tidak disukai.
7. Pilih satu secara acak.

## 6. Batasan Teknis
- **Jangan pakai** endpoint Spotify `recommendations`, `related-artists`, atau `audio-features`. Aplikasi baru tidak dapat mengaksesnya.
- Jangan mengandalkan field `genres` dari Spotify. Gunakan Last.fm.
- Spotify Development Mode: pemilik wajib Premium, maksimal 5 pengguna, hasil pencarian maksimal 10 per permintaan.
- Login memakai Authorization Code with PKCE. Jangan menaruh Client Secret di kode.
- Redirect URI harus HTTPS (alamat Netlify), atau `http://127.0.0.1` saat pengembangan lokal.
- Akun pengguna harus ditambahkan di Spotify Developer Dashboard.
- Periksa dokumentasi resmi terbaru sebelum menulis kode, karena API Spotify sering berubah.

## 7. Data dan Penyimpanan
- Tahap awal tanpa database. Simpan di `localStorage`: album tersimpan, sudah didengar, suka, dan tidak suka.
- API key Last.fm disimpan sebagai environment variable dan dipanggil lewat Netlify Function.

## 8. Desain dan Bahasa
- Mobile-first, sederhana, tidak penuh.
- Satu album menjadi fokus utama layar.
- Teks antarmuka formal dan singkat. Nama dan tagline berbahasa Inggris.
- Tema visual belum diputuskan. Ajukan 2 sampai 3 opsi sebelum membuat.
- Cantumkan sumber data Spotify dan Last.fm.

## 9. Kondisi Kosong dan Error
- Riwayat dengar masih sedikit: minta pengguna memilih genre secara manual.
- Album tidak ditemukan di Spotify: cari kandidat lain otomatis.
- Sesi habis: minta masuk kembali.

## 10. Instruksi untuk AI
1. Baca seluruh brief ini.
2. Ajukan pertanyaan jika ada yang belum jelas.
3. Usulkan struktur dan desain terlebih dahulu.
4. Kerjakan Tahap 1 sampai berjalan, baru lanjut.
5. Jelaskan langkah dengan bahasa sederhana.
