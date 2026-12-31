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
- `node scripts/update-catalog.mjs` - perbarui katalog dari Deezer (+ `--genres-only` untuk backfill genre)
- `node scripts/update-best.mjs` - perbarui metadata 500 album terbaik

## Arsitektur
- `public/catalog.json` (6.777 album/EP, 99 genre, tanpa duplikat), `public/best.json` (Rolling Stone 500, hanya sumber album).
- `scripts/update-catalog.mjs`, `scripts/extra-genres.mjs`, `scripts/update-best.mjs`, `scripts/best-source.json`, `.github/workflows/update-catalog.yml`.
- `src/App.tsx` - routing `/` (Today) & `/collection`; state album harian, filter genre, koleksi, undo toast, export/import, offline banner, bottom nav.
- `src/lib/albums.ts` - loader katalog + Rolling Stone, aturan tahun rilis asli, filter genre, pick harian/acak.
- `src/lib/collection.ts` - `side-two:collection`, migrasi kunci lama tanpa menghapus, export/import/merge, cache similar, daily picks, genre filter.
- `src/lib/deezer.ts` - pencarian album + similar albums via proxy `/api/deezer`.
- `src/components/` - `Sheet`, `GenreSheet`, `AddAlbumSheet`, `SimilarSheet`, `BottomNav`, `UndoToast`, `CoverArt`, `Brand`, `Icons`, `ErrorBoundary`.
- `src/pages/` - `TodayPage.tsx`, `CollectionPage.tsx`.
- `api/deezer.ts` + `netlify/functions/deezer.ts` (dipakai `vite.config.ts` dev/preview & Vercel) dipertahankan.
- Tanpa Spotify API/login.

## Aturan
- Data lama di `localStorage` tidak boleh dihapus; hanya dimigrasikan/dibaca.
- Rahasia di `.env`; jangan commit.
- Perubahan desain mengikuti `DESIGN.md`; teks UI/dates English.
- Setelah perubahan: `npm.cmd run build`, `npm.cmd run lint`, tes alur utama di browser, lalu commit.

## Handoff (sesi v15 - bersih-bersih & sinkronisasi skill mulai-proyek)
- Selesai: PRD/DESIGN/AGENTS/README diselaraskan dengan skill `mulai-proyek` dan kondisi app saat ini; hapus file mati (`public/schedule.json`, logika schedule di `scripts/update-catalog.mjs`, `side-two-brief.md`, `.env.example`, `netlify.toml`, `public/logo.svg`, folder `css/` kosong, export tak terpakai di `src/lib/collection.ts`); hapus `/schedule.json` dari service worker & workflow; SW `side-two-v38`.
- Belum: tes di HP Android asli (instalasi PWA, tombol back perangkat, offline nyata); run manual GitHub Action setelah penghapusan schedule.
- Keputusan: `public/schedule.json` dihapus karena app memilih album harian sendiri secara deterministik dari tanggal + filter dan tidak lagi membacanya; logika schedule di script dihapus agar workflow hanya mengurus `catalog.json` dan `best.json`. Proxy `netlify/functions/deezer.ts` + `api/deezer.ts` tetap dipertahankan karena dipakai dev/preview/produksi.