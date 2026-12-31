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
- `public/catalog.json`, `public/best.json`, `public/schedule.json` - data statis.
- `scripts/update-catalog.mjs`, `scripts/update-best.mjs`, `scripts/best-source.json`, `.github/workflows/update-catalog.yml`.
- `src/App.tsx` - routing (`/`, `/best`, `/you`, `/album/:id`), boot screen, load library, profil, ConfirmDialog global, action handler, SW/banner.
- `src/lib/library.ts` - loader + penggabungan katalog & 500 album terbaik.
- `src/lib/recommend.ts` - profil `side-two:profile`, skor rekomendasi, ranking Best.
- `src/lib/deezer.ts` - detail album + tracklist via proxy `/api/deezer`.
- `src/lib/format.ts`, `src/lib/storage.ts`, `src/lib/toast.ts`, `src/lib/useBack.ts`.
- `src/pages/OnboardingPage.tsx`, `ForYouPage.tsx`, `BestPage.tsx`, `YouPage.tsx`, `AlbumPage.tsx`.
- `src/components/Brand.tsx`, `Icons.tsx`, `CoverArt.tsx`, `AlbumActions.tsx`, `ConfirmDialog.tsx`, `BottomNav.tsx`, `ToastHost.tsx`, `ErrorBoundary.tsx`.
- Proxy `netlify/functions/deezer.ts` (dipakai `api/deezer.ts` & `vite.config.ts` dev/preview).
- Tanpa Spotify API/login.

## Aturan
- Data lama tidak boleh dihapus; profil di `side-two:profile`.
- Rahasia di `.env`; jangan commit.
- Perubahan desain mengikuti `DESIGN.md`.
- Setelah perubahan: build + lint + tes manual di browser + commit.

## Catatan Tes
- Rombak v9 (31 Des 2026) - total UI/UX overhaul: tema gelap navy + emas, layout mobile-first bersih, Best jadi daftar chart vertikal, halaman album header horizontal + kartu metadata + tracklist, You dengan kartu genre & koleksi, onboarding chip scroll + bottom actions, sheet/dialog gelap, SW `side-two-v32`. Tes lokal 44/44 lolos.