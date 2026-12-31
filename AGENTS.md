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

## Arsitektur
- `public/catalog.json` — katalog 4.225 album & EP Deezer per 40 genre (year, kind, nbTracks, duration).
- `public/schedule.json` — jadwal album harian 60 hari ke depan.
- `scripts/update-catalog.mjs` — pembaruan katalog dari Deezer (chart genre, rilis baru, album artis lama) + pembuat jadwal.
- `.github/workflows/update-catalog.yml` — jadwal Senin + manual.
- `src/lib/catalog.ts` — tipe, `loadCatalog()`, `catalogToAlbum()`, generator harian, format tanggal.
- `src/lib/schedule.ts` — pembaca jadwal + fallback deterministik.
- `src/pages/HomePage.tsx` — Beranda satu layar: filter, cover, info, alasan, Buka Spotify, Lewati, Sebelumnya, panel Riwayat 7 hari.
- `src/lib/storage.ts` — migrasi idempoten `side-two:v2` dari kunci lama; data lama tidak dihapus.
- `src/App.tsx` — redirect semua alamat lama ke `/`, banner offline/update, service worker.
- Proxy `netlify/functions/deezer.ts` (dipakai `api/deezer.ts` & `vite.config.ts`) dipertahankan.
- Tanpa Spotify API/login.

## Aturan
- Data lama tidak boleh dihapus; kunci baru `side-two:v2`; jangan hapus data pengguna di `localStorage`.
- Rahasia di `.env`; jangan commit.
- Perubahan desain mengikuti `DESIGN.md`.
- Setelah perubahan: build + lint + tes manual di browser + commit.

## Catatan Tes
- Rombak v4 (31 Des 2026) — generator album harian: Beranda satu layar 360x640 tanpa gulir (logo+tanggal, filter Semua/Album/EP diingat, cover, info, alasan dari tahun/genre/jumlah lagu/durasi, Buka Spotify, Lewati acak, Sebelumnya, panel Riwayat 7 hari); Cari/Koleksi/Catatan/kartu bagikan/navbar dihapus; alamat lama diarahkan ke `/`; katalog 40 genre / 4.225 album & EP (1.446 lama + 2.779 baru; year/kind/nbTracks/duration lengkap; workflow manual pertama menambah 1.200) + `schedule.json` 60 hari (genre diselingi, tanpa ulang <365 hari); workflow `.github/workflows/update-catalog.yml` (Senin + manual); SW `side-two-v27` + network-first `catalog.json`/`schedule.json`.