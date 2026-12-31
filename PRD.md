# Side Two - PRD

## Ringkasan
Side Two adalah PWA rekomendasi album berbahasa Inggris profesional. Pilih genre yang kamu dengar, tandai album dengan Like, Queue (mau didengarkan), atau Add to Collection (sudah didengar), dan dapatkan rekomendasi yang makin sesuai. Tersedia juga 500 album terbaik Rolling Stone (2020) dengan filter genre.

## Layar
- **For You** (`/`): kartu rekomendasi utama dengan cover, judul, artis, meta, 3 tombol aksi (Like, Queue, Add to Collection), tombol Back/Next dengan indikator posisi, dan strip horizontal Up Next. Muat di 360x640 tanpa scroll vertikal.
- **Best** (`/best`): 500 album terbaik dalam grid 3 kolom, filter genre (sheet + Confirm), urutan skor personal kita, 30 per halaman + Show More.
- **You** (`/you`): pilih genre (Edit Genres + Confirm), tab Queue / Collection / Liked, hapus item dan reset dengan Confirm.
- **Album** (`/album/:id`): halaman penuh berisi cover, aksi, metadata (Release Date, Artist, Type, Genres, Tracks, Duration, Label), Open in Spotify, dan Tracklist dari proxy Deezer.
- **Onboarding**: pilih genre (Confirm and Continue) atau Skip for Now.
- Semua keputusan user memakai dialog Confirm/Cancel. Alamat lama diarahkan ke rute baru.

## Data
- `public/catalog.json`, `public/best.json`, `public/schedule.json`.
- `localStorage` `side-two:profile`: `{ onboarded, genres, artists, liked, queue, collection, disliked, skipped }`; data lama tetap aman.

## Teknis
- Vite + React 19 + TypeScript, Vercel. Tanpa login/server baru/database.
- `scripts/update-catalog.mjs`, `scripts/update-best.mjs`, GitHub Actions Senin + manual.
- Service worker `side-two-v32`, network-first `catalog.json`, `schedule.json`, `best.json`.