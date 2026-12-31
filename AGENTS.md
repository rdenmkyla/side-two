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

## Arsitektur
- `public/catalog.json` — katalog gabungan album & EP Deezer (40 genre alfabetis, 1.446 entri; tiap genre punya album & EP; tiap entri punya genre).
- `src/lib/catalog.ts` — tipe, `loadCatalog()`, `catalogToAlbum()`, generator harian, pencarian, helper genre.
- `src/pages/HomePage.tsx` — Beranda: generator satu layar (Back/Skip, Buka Spotify, Aku sudah dengar, Ke Antrean).
- `src/pages/ExplorePage.tsx` — Cari: 40 genre alfabetis + pencarian album/EP (tanpa artis).
- `src/pages/CollectionPage.tsx` — Koleksi: Antrean & Rak, catatan, bagikan; tanpa Cadangan.
- `src/components/AlbumDetail.tsx`, `NoteSheet.tsx`, `ShareSheet.tsx` — overlay.
- `src/lib/storage.ts` — `side-two:v2` + migrasi idempoten dari kunci lama (`side-two:v1`, `side-two:saved-items`).
- `src/lib/deezer.ts` — `getAlbumDetails` (daftar lagu) dan `getImageDataUrl` (proxy gambar kartu bagikan).
- Proxy `netlify/functions/deezer.ts` (dipakai `api/deezer.ts` & `vite.config.ts`) jangan dihapus.
- Tanpa Spotify API/login.

## Aturan
- Data lama tidak boleh dihapus; kunci baru `side-two:v2`.
- Rahasia di `.env`; jangan commit.
- Perubahan desain mengikuti `DESIGN.md`.
- Setelah perubahan: build + lint + tes manual di browser + commit.

## Catatan Tes
- Rombak v3 — album generator (31 Des 2026): katalog 40 genre / 1.446 album & EP (1.143 album, 303 EP), semua genre punya album & EP; Beranda generator 100dvh tanpa scroll dengan Back/Skip + Buka Spotify/Aku sudah dengar/Ke Antrean; Cari = genre alfabetis + pencarian album/EP (tanpa artis); Koleksi tanpa Cadangan, tetap dengan catatan & Bagikan; navbar melayang; SW `side-two-v26` + cache `/catalog.json`.
