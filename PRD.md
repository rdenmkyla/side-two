# Side Two — PRD

## Ringkasan
Side Two adalah PWA **album generator** sederhana: buka aplikasi, dapat satu album atau EP hari ini, lalu buka di Spotify. Katalog gabungan album & EP dari Deezer, ditambah otomatis setiap minggu lewat skrip katalog.

## Layar
- **Beranda** (`/`): satu layar tanpa scroll.
  1. Logo dan tanggal.
  2. Cover besar.
  3. Judul, artis, tahun, Album atau EP, genre.
  4. Satu kalimat alasan dari data katalog (tahun, genre, jumlah lagu, durasi).
  5. Tombol utama **Buka Spotify**.
  6. Tombol kedua **Lewati** (memilih acak, tidak mengubah album hari ini).
  7. Ikon **Sebelumnya**.
- **Filter**: Semua, Album, EP; pilihan diingat di `localStorage`.
- **Riwayat 7 hari**: panel bawah berisi album harian yang tampil selama 7 hari terakhir.
- Semua alamat lama diarahkan ke `/`.

## Data
- `public/catalog.json`: katalog 3.025 album & EP Deezer per genre; tiap entri punya `id`, `deezerId`, `title`, `artist`, `year`, `kind`, `coverUrl`, `genres`, `nbTracks`, `duration`. ID lama tidak berubah dan entri lama tidak dihapus.
- `public/schedule.json`: jadwal album harian 60 hari ke depan; tanggal yang sudah terjadwal tidak berubah. Tidak ada album berulang dalam 365 hari; genre diselingi.
- `localStorage`: data lama (`side-two:v2`, `side-two:v1`, `side-two:saved-items`) tidak dihapus; tetap dimigrasikan idempoten ke `side-two:v2`. Kunci baru `side-two:filter` menyimpan pilihan filter.
- `sessionStorage`: riwayat tombol Sebelumnya/Lewati pada hari yang sama.

## Teknis
- Vite + React 19 + TypeScript, deploy Vercel. Tanpa login, server baru, atau database.
- Aplikasi membaca `catalog.json` dan `schedule.json` dari jaringan dulu, jatuh ke cache service worker saat offline. Jika jadwal tidak tersedia, pilihan harian dibuat deterministik dari tanggal lokal.
- `scripts/update-catalog.mjs` memperbarui katalog dari API publik Deezer (chart per genre, rilis baru, album artis yang sudah ada) dan membuat jadwal harian. Dijalankan otomatis oleh GitHub Actions tiap Senin dan bisa manual.
- Tidak memakai Spotify API/login; tautan Spotify memakai halaman pencarian Spotify.