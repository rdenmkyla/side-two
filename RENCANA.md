# RENCANA.md: Side Two, lengkap sampai selesai

Untuk AI coding agent. Baca seluruh file sebelum mengubah kode.

## 0. Cara kerja
- Kerjakan fase 1 sampai 8 berurutan. Jangan berhenti di tengah fase.
- Akhir tiap fase: build, lint, tes manual, centang, commit, lapor singkat.
- Lanjut jika lolos. Jika gagal, perbaiki dulu.
- Kerja di branch `v2`. Merge ke `main` hanya di fase 8 (push ke `main` langsung deploy).
- Pemilik menyetujui perubahan PRD dan DESIGN sesuai file ini.
- Jika bentrok dengan `AGENTS.md`, `PRD.md`, atau `DESIGN.md`, file ini menang.
- Jangan tambah fitur di luar file ini.

## 1. Produk
- PWA pribadi, satu pemakai, HP Android (Samsung).
- Tujuan: temukan album, dengar di Spotify, ingat apa yang dipikirkan.
- Tidak memutar lagu. Tidak menebak selera. Berguna tanpa login.

## 2. Teknis saat ini
- Vite, React 19, TypeScript. Deploy Vercel. Repo: https://github.com/rdenmkyla/side-two
- `src/pages/`: Home, Rekomendasi, Explore, Collection, Callback.
- `src/lib/`: catalog, deezer, match, recommend, spotifyApi, spotifyAuth, storage, active.
- `src/data/curated.ts`: 50 album.
- Proxy `netlify/functions/deezer.ts`, dipakai `api/deezer.ts` dan `vite.config.ts`. Jangan dihapus.
- Aksi proxy: `search-artists`, `similar-artists`, `artist-albums`, `album-lookup`, `album-details`.
- Penyimpanan: `side-two:v1` (heard, saved, disliked, liked), `side-two:saved-items`.
- Windows: pakai `npm.cmd run dev|build|lint`.

## 3. Aturan teknis
- Tanpa server atau database baru. Data pengguna di browser.
- Tanpa endpoint Spotify `recommendations`, `related-artists`, `audio-features`, atau field `genres`.
- Rahasia di `.env`. Jangan commit.
- Data lama tidak boleh dihapus.

## 4. Desain
- Latar `#f7f5f0`, navy `#14233b`, biru `#27446b`, emas `#e3b866`, teks redup `#565f70`, garis `#dcd6c8`.
- Ceria dan rapi: judul tebal membulat (Nunito 800, simpan lokal di `public/fonts/`), kartu radius 20px, tombol dengan bayangan bawah 4px.
- Logo `public/logo.svg`.
- Satu tombol utama per layar. Area sentuh minimal 44px. Lebar 360px tanpa geser samping.
- Tanpa gradient, glassmorphism, emoji.
- Bahasa Indonesia, pendek, pakai "kamu".

## 5. Layar
Navbar: **Hari ini** `/`, **Cari** `/jelajah`, **Koleksi** `/koleksi`.

| Layar | Isi |
| --- | --- |
| Hari ini | Cover, judul, artis, tahun, alasan. Buka Spotify (utama), Aku sudah dengar, Simpan |
| Cari | Kotak cari, "Mulai dari album ini", dua musisi mirip |
| Detail | Cover, daftar lagu, Buka Spotify, Simpan, Aku sudah dengar |
| Catatan | Suka / Biasa / Tidak, satu kalimat (maks 140), Simpan ke rak |
| Koleksi | Tab "Antrean" (disimpan) dan "Rak" (sudah didengar) |
| Kartu bagikan | Pratinjau, Simpan gambar |

## 6. Data
Kunci baru `side-two:v2`:

```ts
type Entry = {
  album: CatalogAlbum            // dari src/lib/catalog.ts
  status: 'queued' | 'heard'
  rating?: 'like' | 'ok' | 'dislike'
  note?: string
  addedAt: string                // ISO
  heardAt?: string
}
type Store = { version: 2; entries: Record<string, Entry> }
```

## 7. Fase

### Fase 1: dokumen dan cadangan
- [x] Buat branch `v2`.
- [x] Perbarui `PRD.md`, `DESIGN.md`, `AGENTS.md` sesuai file ini.
- Lolos: tidak ada aturan bentrok.

### Fase 2: penyimpanan
- [x] Buat penyimpanan `side-two:v2`.
- [x] Migrasi dari kunci lama. Pelajari dulu format ID (Spotify, `sp:`, Deezer). `saved` jadi `queued`. `heard` jadi `heard`. `liked` dan `disliked` jadi rating.
- [x] ID tanpa detail album tetap disimpan di kunci lama.
- [x] Jangan hapus kunci lama.
- Lolos: data lama tampil; migrasi dua kali tidak menggandakan.

### Fase 3: navigasi dan bersih-bersih
- [x] Tiga menu.
- [x] Hapus halaman Rekomendasi, tarik refresh, splash, `TasteSheet` jika tidak dipakai.
- [x] `/rekomendasi` dan `/dengaran` diarahkan ke `/`.
- [x] Hapus kode mati.
- Lolos: tidak ada tautan rusak.

### Fase 4: Hari ini
- [x] Album dipilih dari tanggal lokal. Sama sepanjang hari.
- [x] Lewati album yang sudah didengar. Jika habis, tampilkan pesan.
- [x] Tambah `reason` untuk 50 album di `curated.ts`. Satu kalimat, fakta yang bisa dicek. Ragu berarti kosong. Buat daftar untuk dicek pemilik.
- Lolos: muat ulang tidak mengganti album; ganti tanggal mengganti album.

### Fase 5: Cari
- [x] Cari musisi.
- [x] "Mulai dari album ini": album studio paling populer dari proxy.
- [x] Dua musisi mirip. Label "Mirip dengan {artis}".
- [x] Tombol "Lihat semua album", urut tanggal terbaru.
- [x] Jika login, "Dari dengaranmu": maksimal 3 artis teratas Spotify sebagai tombol pencarian.
- Lolos: kosong, lambat, gagal, offline punya tampilan.

### Fase 6: Catatan, Koleksi
- [x] "Aku sudah dengar" membuka Catatan. Catatan boleh dilewati.
- [x] "Buka Spotify" tidak menandai sudah didengar.
- [x] Antrean dan Rak. Catatan bisa diubah. Hapus pakai konfirmasi di dalam halaman.
- Lolos: data bertahan setelah aplikasi ditutup.

### Fase 7: bagikan dan cadangan
- [x] Kartu 1080x1920 dengan canvas: cover, judul, artis, catatan, logo.
- [x] Jika cover kena CORS, ambil lewat proxy (hanya domain `dzcdn.net` dan `scdn.co`).
- [x] Simpan gambar atau Web Share.
- [x] Ekspor dan impor JSON. Validasi file. Gabung, jangan timpa.
- Lolos: gambar tersimpan di HP; ekspor, hapus data, impor kembali utuh.

### Fase 8: rilis
- [x] Naikkan versi cache `public/sw.js`.
- [x] Perbarui manifest, screenshot, halaman offline.
- [x] Tes 360px, 390px, desktop, install PWA, offline, login Spotify. (Catatan: 360/390/desktop, offline SW, mock login, URL authorize PKCE diuji di browser agent; install PWA di HP, login Spotify asli, dan Web Share hanya bisa diuji pemilik.)
- [x] Build dan lint lolos. Merge ke `main`. Cek situs Vercel.
- [x] Tulis `README.md`: cara jalan lokal dan cadangan data.

## 8. Selesai jika
- [x] Semua fase dicentang.
- [x] Bisa: buka, dengar, catat, lihat rak, bagikan, cadangkan.
- [x] Data lama aman.

## 9. Setelah rilis
Pakai 2 minggu. Catat yang mengganggu. Baru rencanakan versi berikutnya.

## 10. Daftar UI/UX (cek di fase 3 sampai 8)

### Tampilan
- [x] Jarak hanya 4, 8, 12, 16, 24, 32.
- [x] Ukuran teks: 28 judul, 20 subjudul, 16 isi, 14 keterangan.
- [x] Tombol, kartu, ikon satu gaya di semua layar.
- [x] Satu set ikon garis.
- [x] Cover selalu 1:1, ada gambar cadangan.
- [x] Kontras teks minimal 4,5:1.

### Alur
- [x] Tujuan utama tercapai maksimal 3 ketukan.
- [x] Tombol utama di bawah, terjangkau jempol.
- [x] Tombol kembali Android jalan benar (detail tertutup dulu).
- [x] Posisi gulir dan hasil cari tetap saat kembali.
- [x] Pindah halaman tanpa muat ulang.

### Respons
- [x] Tombol berubah saat ditekan.
- [x] Skeleton saat memuat, tanpa lompatan layout.
- [x] Toast setelah simpan, ada "Urungkan".
- [x] Animasi 150 sampai 250 ms, hormati reduced motion.

### Kondisi
- [x] Kosong: jelaskan dan beri satu tombol.
- [x] Error: bahasa biasa, ada "Coba lagi".
- [x] Offline: rak dan catatan tetap bisa dibuka.
- [x] Teks panjang dipotong rapi.

### Rasa aplikasi
- [x] Bisa dipasang, ikon dan warna status bar pas.
- [x] Aman dari area notch dan navigasi.
- [x] Keyboard tidak menutup input.
- [x] Buka pertama cepat.

## 11. Jebakan
- Preview Vercel beda alamat: login Spotify gagal kecuali redirect URI didaftarkan. Tes login di lokal (`http://127.0.0.1:5173/callback`).
- `localStorage` terpisah per alamat. Tes migrasi dengan data contoh lama di lokal.
- `VITE_SPOTIFY_CLIENT_ID` terlihat di browser. Itu normal. Jangan taruh Client Secret.
- Spotify developer mode: pemilik wajib Premium.
- Jangan klaim "lolos tes" tanpa menjalankan. Sebutkan apa yang belum dites.
- Tes di HP asli hanya bisa dilakukan pemilik.
