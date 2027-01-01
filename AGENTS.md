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
- `public/catalog.json` (10.234 album/EP, 99 genre, tanpa duplikat), `public/best.json` (Rolling Stone 500, hanya sumber album).
- `scripts/update-catalog.mjs`, `scripts/extra-genres.mjs`, `scripts/update-best.mjs`, `scripts/fallback-sources.mjs` (MusicBrainz + Cover Art Archive + iTunes), `scripts/best-source.json`, `.github/workflows/update-catalog.yml` (Senin 02:00 UTC + manual).
- `src/App.tsx` - routing `/` (Today) & `/collection`; state album harian, filter genre, koleksi, undo toast, export/import, offline banner, bottom nav.
- `src/lib/albums.ts` - loader katalog + Rolling Stone, aturan tahun rilis asli, filter genre, pick harian/acak.
- `src/lib/collection.ts` - `side-two:collection`, migrasi kunci lama tanpa menghapus, export/import/merge, daily picks, genre filter.
- `src/lib/deezer.ts` - pencarian album via proxy `/api/deezer` (Find similar sudah dihapus).
- `src/components/` - `Sheet`, `GenreSheet`, `AddAlbumSheet`, `BottomNav`, `UndoToast`, `CoverArt`, `Brand`, `Icons`, `ErrorBoundary`.
- `src/pages/` - `TodayPage.tsx`, `CollectionPage.tsx`.
- `api/deezer.ts` + `netlify/functions/deezer.ts` (dipakai `vite.config.ts` dev/preview & Vercel) dipertahankan.
- Tanpa Spotify API/login.

## Aturan
- Data lama di `localStorage` tidak boleh dihapus; hanya dimigrasikan/dibaca.
- Rahasia di `.env`; jangan commit.
- Perubahan desain mengikuti `DESIGN.md`; teks UI/dates English.
- Setelah perubahan: `npm.cmd run build`, `npm.cmd run lint`, tes alur utama di browser, lalu commit.

## Handoff (sesi v30 - update database dijalankan + fallback MusicBrainz/iTunes)
- Selesai: update database lokal dijalankan: `catalog.json` 6.777 -> 10.234 album/EP (+3.457 baru, 99 genre, 0 duplikat), `best.json` 500 album (493 bergenre); fallback `scripts/fallback-sources.mjs` ditambahkan (MusicBrainz API + Cover Art Archive lalu iTunes Search API, tanpa API key, rate limit diatur) dan dipakai di `update-catalog.mjs` (enrichment data lama + detail kandidat gagal) dan `update-best.mjs` (sebelum fallback tanpa cover); SW image cache mengizinkan host coverartarchive/archive.org/mzstatic; jadwal workflow tetap Senin 02:00 UTC + manual `workflow_dispatch`; SW `side-two-v50`; README/PRD/AGENTS diselaraskan.
- Belum: tes di HP Android asli (instalasi PWA, tombol back perangkat, offline nyata); run manual GitHub Action.
- Keputusan: tanggal tidak ditampilkan di UI; update tidak auto-skipWaiting agar user mendapat notifikasi dan memilih Reload; cover tanpa shadow/dekorasi latar; For You tidak boleh di-scroll; Collection bisa di-scroll dengan navbar fixed; album For You selalu berbeda tiap buka (bukan stabil per tanggal lagi).