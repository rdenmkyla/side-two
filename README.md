# Side Two

Rekomendasi album berdasarkan musik yang kamu dengar, plus 500 album terbaik yang pernah ada. Buka album di Spotify.

## Fitur

- **Untukmu** (`/`): onboarding pilih genre dan artis yang kamu dengar, lalu rekomendasi album personal dengan alasan yang jelas. Tandai **Suka**, **Tidak suka**, atau **Sembunyi**; rekomendasi menyesuaikan otomatis.
- **Terbaik** (`/terbaik`): 500 album dari Rolling Stone 500 Greatest Albums of All Time (2020), diurutkan sesuai selera atau peringkat, dengan peringkat, cover, dan tautan Spotify.
- **Selera** (`/kamu`): atur genre/artis yang kamu dengar, lihat album yang disukai, reset selera.
- Detail album (bottom sheet): cover, info, peringkat terbaik bila ada, alasan, **Buka Spotify**, Suka/Tidak suka.
- Navigasi bawah tiga tab; alamat lama diarahkan ke `/`.

## Data

- `public/catalog.json` — 6.849 album & EP Deezer (5.766 album, 1.083 EP) dalam 40 genre, lengkap dengan `year`, `kind`, `nbTracks`, `duration`.
- `public/best.json` — 500 album terbaik Rolling Stone (2020) dengan peringkat, cover, genre, Spotify; sumber di `scripts/best-source.json`, diperbarui `scripts/update-best.mjs`.
- `public/schedule.json` — jadwal album harian 60 hari.
- `side-two:profile` (`localStorage`) — `{ onboarded, genres, artists, liked, disliked, skipped }`; data lama (`side-two:v2`, `side-two:v1`, `side-two:saved-items`) tidak dihapus dan tetap dimigrasikan.

## Menjalankan lokal

Butuh Node.js dan `npm` (di Windows pakai `npm.cmd`).

```bash
npm.cmd install
npm.cmd run dev
```

Buka `http://127.0.0.1:5173`.

Perintah lain: `npm.cmd run build`, `npm.cmd run lint`, `npm.cmd run preview`, `node scripts/update-catalog.mjs`, `node scripts/update-best.mjs`.

GitHub Actions `.github/workflows/update-catalog.yml` berjalan tiap Senin dan bisa manual untuk memperbarui katalog, jadwal, dan metadata album terbaik; commit hanya jika berubah.

## Teknologi

- Vite, React 19, TypeScript, CSS murni.
- Font Nunito di-host lokal di `public/fonts/`.
- PWA: `public/manifest.webmanifest`, service worker `public/sw.js` (cache `side-two-v28`, network-first `catalog.json`/`schedule.json`/`best.json`), halaman offline `public/offline.html`.
- Deploy Vercel; push ke `main` otomatis deploy.