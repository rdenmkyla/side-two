# Side Two — PRD

## Ringkasan
Side Two adalah PWA rekomendasi album: buka aplikasi, pilih musik yang kamu dengar (genre, artis, suka/tidak suka), lalu dapatkan rekomendasi album yang makin pas dari waktu ke waktu. Ada juga daftar 500 album terbaik yang pernah ada (Rolling Stone 500 Greatest Albums of All Time, 2020) yang bisa diurutkan sesuai selera.

## Layar
- **Untukmu** (`/`):
  - Onboarding pertama kali: pilih genre dan artis yang kamu dengar (atau lewati untuk melihat album terbaik dulu).
  - Daftar rekomendasi: cover, judul, artis, tahun, Album/EP, genre, satu kalimat alasan (dari selera + peringkat terbaik), dan tombol Suka, Tidak suka, Sembunyi.
  - Detail album (bottom sheet): cover besar, info, alasan, Buka Spotify, Suka/Tidak suka.
- **Terbaik** (`/terbaik`):
  - 500 album terbaik Rolling Stone (2020) dalam grid 2 kolom dengan peringkat.
  - Diurutkan sesuai selera (skor kecocokan) atau sesuai peringkat; tampil 60 per halaman dengan tombol Tampilkan 60 lagi.
- **Selera** (`/kamu`):
  - Atur genre dan artis yang kamu dengar.
  - Daftar album yang kamu suka (bisa dihapus), reset selera.
- Navigasi bawah tiga tab: Untukmu, Terbaik, Selera. Alamat lama diarahkan ke `/`.

## Data & Personalisasi
- `public/catalog.json`: katalog album & EP Deezer per 40 genre (6.849 entri saat rilis dan terus bertambah tiap Senin; year, kind, nbTracks, duration).
- `public/best.json`: 500 album terbaik dari Rolling Stone 500 Greatest Albums of All Time (2020), dengan cover, genre, tautan Spotify album, dan peringkat.
- `localStorage` `side-two:profile`: `{ onboarded, genres: string[], artists: string[], liked: string[], disliked: string[], skipped: string[] }`. Data lama (`side-two:v2`, `side-two:v1`, `side-two:saved-items`) tidak dihapus dan tetap dimigrasikan idempoten.
- Rekomendasi: skor dari bobot genre/artis yang dipilih + album yang disukai/tidak disukai + boost album terbaik; album yang sudah disukai, tidak disukai, atau disembunyikan tidak muncul lagi. Alasan selalu menyebut fakta dari data (nama artis/genre yang cocok, peringkat terbaik).

## Teknis
- Vite + React 19 + TypeScript, deploy Vercel. Tanpa login, server baru, atau database.
- Data diambil dari jaringan dulu dengan cache cadangan di service worker (`catalog.json`, `schedule.json`, `best.json`).
- `scripts/update-catalog.mjs`: memperbarui katalog dari API publik Deezer (chart per genre, rilis baru, album artis yang sudah ada) dan membuat `schedule.json` 60 hari.
- `scripts/update-best.mjs`: melengkapi metadata 500 album terbaik (cover, Spotify, genre) dari katalog + Deezer; sumber peringkat di `scripts/best-source.json`.
- GitHub Actions tiap Senin dan manual menjalankan kedua skrip; commit hanya jika data berubah.
- Tidak memakai Spotify API/login; tautan Spotify memakai album Spotify atau halaman pencarian Spotify.