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
- `public/catalog.json` - katalog album & EP Deezer per 40 genre (year, kind, nbTracks, duration).
- `public/best.json` - 500 album terbaik Rolling Stone (2020).
- `public/schedule.json` - jadwal album harian 60 hari.
- `scripts/update-catalog.mjs`, `scripts/update-best.mjs`, `scripts/best-source.json`.
- `.github/workflows/update-catalog.yml` - Senin + manual.
- `src/lib/catalog.ts`, `src/lib/best.ts`, `src/lib/deezer.ts`, `src/lib/recommend.ts`, `src/lib/format.ts`.
- `src/pages/HomePage.tsx` - orchestrator: boot screen, onboarding, routing tab, ConfirmDialog global.
- `src/pages/ForYouPage.tsx`, `BestPage.tsx`, `YouPage.tsx`, `AlbumDetailPage.tsx`.
- `src/components/AlbumActionButtons.tsx`, `ConfirmDialog.tsx`, `CoverArt.tsx`, `Icons.tsx`.
- `src/App.tsx` - route `/`, `/best`, `/you`, `/album/:id`; redirect `/terbaik` - `/best`, `/kamu` - `/you`, alamat lama lain - `/`.
- `src/lib/storage.ts` - migrasi idempoten `side-two:v2` dari kunci lama; data lama tidak dihapus.
- Proxy `netlify/functions/deezer.ts` (dipakai `api/deezer.ts` & `vite.config.ts` dev/preview) menyediakan detail album + tracklist + label.
- Tanpa Spotify API/login.

## Aturan
- Data lama tidak boleh dihapus; profil di `side-two:profile`; jangan hapus data pengguna di `localStorage`.
- Rahasia di `.env`; jangan commit.
- Perubahan desain mengikuti `DESIGN.md`.
- Setelah perubahan: build + lint + tes manual di browser + commit.

## Catatan Tes
- Rombak v7 (31 Des 2026) - tampilan dipadatkan (grid Best 3 kolom, ukuran teks/cover lebih kecil, jarak rapat); For You punya tombol Back/Next + indikator posisi; boot screen & animasi; UI bahasa Inggris profesional; For You 3 aksi (Like/Queue/Add to Collection) + Confirm, tanpa alasan, muat 360x640 tanpa scroll vertikal; halaman detail album `/album/:id` dengan metadata + tracklist + Spotify; Best dengan filter genre + Confirm dan urutan skor personal; halaman You dengan genre + koleksi Queue/Collection/Liked + Confirm; animasi boot & interaksi; SW `side-two-v30`. Tes lokal 41/41 lolos.