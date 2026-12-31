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

## Handoff (sesi v22 - For You tanpa shadow & tanpa scroll)
- Selesai: shadow cover & skeleton di For You dihapus; scroll For You dihilangkan (`.today` overflow hidden, media short-height scroll dihapus, ukuran cover `min(70vw, calc(100dvh - 398px), 310px)`, offline `min(62vw, calc(100dvh - 434px), 270px)` agar konten tetap muat); garis emas di bawah judul, jarak tombol 12px/8px, notifikasi update di atas (Reload + dismiss), bottom nav For You, chip genre stabil, tanpa tanggal, Find similar sudah dihapus; SW `side-two-v43`.
- Belum: tes di HP Android asli (instalasi PWA, tombol back perangkat, offline nyata); run manual GitHub Action.
- Keputusan: tanggal tidak ditampilkan di UI; update tidak auto-skipWaiting agar user mendapat notifikasi dan memilih Reload; cover tanpa shadow/dekorasi latar; For You tidak boleh di-scroll/digeser.