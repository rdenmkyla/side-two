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
- `node scripts/update-best.mjs` - perbarui metadata 500 album terbaik

## Arsitektur
- `public/catalog.json` (tanpa duplikat), `public/best.json`, `public/schedule.json`.
- `scripts/update-catalog.mjs`, `scripts/extra-genres.mjs` (59 genre tambahan -> total 99 genre, `--genres-only` untuk backfill cepat), `scripts/update-best.mjs`, `scripts/best-source.json`, `.github/workflows/update-catalog.yml`.
- `src/App.tsx` - routing `/` (Today) & `/collection`; state album harian, filter genre, koleksi, undo toast, export/import, offline banner, bottom nav.
- `src/lib/albums.ts` - loader katalog + Rolling Stone, aturan tahun rilis asli, filter genre, pick harian/acak.
- `src/lib/collection.ts` - penyimpanan `side-two:collection`, migrasi dari kunci lama tanpa menghapus, export/import/merge, cache similar, daily picks, genre filter.
- `src/lib/deezer.ts` - pencarian album + similar albums via proxy `/api/deezer`.
- `src/components/` - `Sheet`, `GenreSheet`, `AddAlbumSheet`, `SimilarSheet`, `BottomNav`, `UndoToast`, `CoverArt`, `Brand`, `Icons`, `ErrorBoundary`.
- `src/pages/` - `TodayPage.tsx`, `CollectionPage.tsx`.
- Proxy `netlify/functions/deezer.ts` (dipakai `api/deezer.ts` & `vite.config.ts` dev/preview) dipertahankan.
- Tanpa Spotify API/login.

## Aturan
- Data lama di `localStorage` tidak boleh dihapus; hanya dimigrasikan/dibaca.
- Rahasia di `.env`; jangan commit.
- Perubahan desain mengikuti `DESIGN.md`.
- Setelah perubahan: build + lint + tes manual di browser + commit.

## Catatan Tes
- Rombak v14 (31 Des 2026) - tombol Genre dipindah ke pojok kanan atas topbar; tanggal pindah ke baris tengah di bawah header; cover lebih besar (240px di 360x640) tanpa tabrakan; SW `side-two-v37`.
- Rombak v13 (31 Des 2026) - tombol Previous digabung ke baris aksi bawah (4 tombol ikon+label: Previous, Shuffle, Save, Listened), tombol Genre di tengah di atas cover, ukuran cover disesuaikan agar tidak menabrak; SW `side-two-v37`.
- Rombak v12 (31 Des 2026) - pilihan genre diperluas dari 40 menjadi 99 genre (59 genre tambahan via `scripts/extra-genres.mjs`, 1.988 album mendapat tag baru, semua genre terisi); SW `side-two-v37`.
- Rombak v11 (31 Des 2026) - Today + Collection (English, light theme): filter genre multi-select tersimpan + album harian stabil; Save/Listened + Shuffle/Previous + Undo; Collection 2 tab, search, filter genre, Add album via proxy, Find similar + cache, Export/Import JSON; migrasi data lama; tahun asli/tersembunyi; katalog dedupe; SW `side-two-v37`. Tes lokal 33/33 + 25/25 lolos.