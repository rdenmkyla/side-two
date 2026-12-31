# Side Two - PRD

## Ringkasan
Side Two adalah PWA rekomendasi album berbahasa Inggris profesional: pilih genre yang kamu dengar, tandai album dengan Like, Queue (mau didengarkan), atau Add to Collection (sudah didengar), dan dapatkan rekomendasi yang makin sesuai. Tersedia juga 500 album terbaik Rolling Stone (2020) dengan filter genre.

## Layar
- **For You** (`/`): satu rekomendasi utama dengan cover, judul, artis, meta, dan 3 tombol aksi (Like, Queue, Add to Collection). Alasan rekomendasi tidak ditampilkan. Di bawahnya strip horizontal "Up Next" yang bisa digeser; tap album membuka halaman detail.
- **Best** (`/best`): 500 album terbaik Rolling Stone 2020 dalam grid 2 kolom. Tombol filter genre membuka sheet dengan pilihan genre + Confirm. Tanpa filter genre, urutan memakai skor personal kita; dengan genre, daftar difilter dan diurutkan dengan skor yang sama. Tampil 30 per halaman + Show 30 More.
- **You** (`/you`): section Genres You Listen To (Edit Genres + Confirm), tab koleksi Queue / Collection / Liked, hapus item dengan Confirm, dan Reset Taste and History dengan Confirm.
- **Album detail** (`/album/:id`): halaman penuh (bukan pop-up) berisi cover, judul, artis, tombol aksi dengan Confirm, metadata (Release Date, Artist, Type, Genres, Tracks, Duration, Label), Open in Spotify, dan Tracklist dari proxy Deezer.
- **Navigasi bawah**: For You, Best, You. Alamat lama (`/terbaik`, `/kamu`, `/koleksi`, dll.) diarahkan ke rute baru yang sesuai.

## Data & Personalisasi
- `public/catalog.json`: katalog album & EP Deezer per 40 genre (6.849 entri saat rilis; year, kind, nbTracks, duration).
- `public/best.json`: 500 album terbaik Rolling Stone 2020 (peringkat, cover, genre, Spotify).
- `localStorage` `side-two:profile`: `{ onboarded, genres, artists, liked, queue, collection, disliked, skipped }`. Data lama tidak dihapus.
- Semua keputusan user (Like, Queue, Add to Collection, Edit Genres, hapus item, reset) memakai tombol Confirm.

## Teknis
- Vite + React 19 + TypeScript, deploy Vercel. Tanpa login/server baru/database.
- `scripts/update-catalog.mjs` dan `scripts/update-best.mjs`; workflow GitHub Actions tiap Senin + manual.
- Service worker `side-two-v29`, network-first untuk `catalog.json`, `schedule.json`, `best.json`.