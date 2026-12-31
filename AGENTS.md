# AGENTS.md - Side Two

## Referensi
- Baca `PRD.md` dan `DESIGN.md` sebelum sesi apa pun.

## Repo & Deploy
- GitHub: <https://github.com/rdenmkyla/side-two> (branch `main`; push otomatis deploy Vercel).
- Vercel: <https://side-two-xi.vercel.app> (project `side-two`).

## Perintah (Windows)
> Selalu pakai `npm.cmd` (PowerShell memblokir `npm`).

- `npm.cmd run dev` - `http://127.0.0.1:5173`
- `npm.cmd run build` - TypeScript + build production
- `npm.cmd run lint` - ESLint
- `node scripts/update-catalog.mjs` - perbarui katalog + jadwal dari Deezer
- `node scripts/update-best.mjs` - perbarui metadata 500 album terbaik (tahun rilis asli)

## Arsitektur
- `public/catalog.json`, `public/best.json`, `public/schedule.json` - data statis.
- `scripts/update-catalog.mjs`, `scripts/update-best.mjs`, `scripts/best-source.json`, `.github/workflows/update-catalog.yml`.
- `src/App.tsx` - satu layar album hari ini: tanggal, cover, judul, artis, tahun/genre, tombol Buka Spotify + Acak lagi; redirect semua path ke `/`; banner offline.
- `src/lib/albums.ts` - loader gabungan katalog + Rolling Stone, aturan tahun rilis asli/tersembunyi, pemilihan album harian deterministik, pemilihan acak.
- `src/components/Brand.tsx`, `CoverArt.tsx`, `Icons.tsx`, `ErrorBoundary.tsx`.
- Proxy `netlify/functions/deezer.ts` (dipakai `api/deezer.ts` & `vite.config.ts` dev/preview) dipertahankan.
- Tanpa Spotify API/login.

## Aturan
- Data pengguna di `localStorage` tidak dihapus (aplikasi tidak menulis localStorage).
- Rahasia di `.env`; jangan commit.
- Perubahan desain mengikuti `DESIGN.md`.
- Setelah perubahan: build + lint + tes manual di browser + commit.

## Catatan Tes
- Rombak v10 (31 Des 2026) - disederhanakan total menjadi satu layar "Album hari ini" berbahasa Indonesia bertema terang; Rolling Stone hanya sumber album; tahun rilis asli/tersembunyi jika ragu; tombol Buka Spotify + Acak lagi; SW `side-two-v33`. Tes lokal 14/14 lolos.