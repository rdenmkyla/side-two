# AGENTS.md — Side Two

## Referensi
- Baca `PRD.md` dan `DESIGN.md` sebelum sesi apa pun.

## Repo & Deploy
- GitHub: <https://github.com/rdenmkyla/side-two> (branch `main`; push otomatis deploy Vercel).
- Vercel: <https://side-two-xi.vercel.app> (project `side-two`).

## Perintah (Windows)
> Selalu pakai `npm.cmd` (PowerShell memblokir `npm`).

- `npm.cmd run dev` — `http://127.0.0.1:5173`
- `npm.cmd run build` — TypeScript + build production
- `npm.cmd run lint` — ESLint
- `node scripts/update-catalog.mjs` — perbarui katalog + jadwal dari Deezer
- `node scripts/update-best.mjs` — perbarui metadata 500 album terbaik

## Arsitektur
- `public/catalog.json` — katalog 6.849 album & EP Deezer per 40 genre (terus bertambah tiap Senin) (year, kind, nbTracks, duration).
- `public/schedule.json` — jadwal album harian 60 hari ke depan.
- `public/best.json` — 500 album terbaik Rolling Stone (2020) dengan peringkat, cover, genre, Spotify.
- `scripts/update-catalog.mjs` — pembaruan katalog dari Deezer + pembuat jadwal.
- `scripts/update-best.mjs` + `scripts/best-source.json` — pembuat metadata 500 album terbaik.
- `.github/workflows/update-catalog.yml` — jadwal Senin + manual (katalog, jadwal, album terbaik).
- `src/lib/catalog.ts`, `src/lib/best.ts` — loader data.
- `src/lib/recommend.ts` — profil selera (`side-two:profile`), penggabungan katalog + album terbaik, skor rekomendasi, alasan.
- `src/pages/HomePage.tsx` — tiga tab: Untukmu, Terbaik, Selera; onboarding, daftar/grid album, panel detail.
- `src/components/AlbumSheet.tsx`, `CoverArt.tsx`, `Icons.tsx` — komponen UI.
- `src/lib/storage.ts` — migrasi idempoten `side-two:v2` dari kunci lama; data lama tidak dihapus.
- `src/App.tsx` — routing `/`, `/terbaik`, `/kamu`; redirect alamat lama ke `/`; banner offline/update; service worker.
- Proxy `netlify/functions/deezer.ts` (dipakai `api/deezer.ts` & `vite.config.ts`) dipertahankan.
- Tanpa Spotify API/login.

## Aturan
- Data lama tidak boleh dihapus; kunci profil baru `side-two:profile`; jangan hapus data pengguna di `localStorage`.
- Rahasia di `.env`; jangan commit.
- Perubahan desain mengikuti `DESIGN.md`.
- Setelah perubahan: build + lint + tes manual di browser + commit.

## Catatan Tes
- Rombak v5 (31 Des 2026) — rekomendasi personal + 500 album terbaik: onboarding genre/artis, profil `side-two:profile`, engine skor (genre/artis/suka/tidak suka + boost album terbaik), tab Untukmu/Terbaik/Selera, 500 album terbaik Rolling Stone 2020 (`best.json`, 475 ber-cover), bottom sheet detail + Buka Spotify, SW `side-two-v28` network-first `catalog.json`/`schedule.json`/`best.json`. Tes lokal 16/16 lolos (onboarding, saran artis, rekomendasi, suka, sheet, Terbaik 60 tile, Selera, reload, 360px, redirect, offline).