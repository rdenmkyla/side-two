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
- `npm.cmd test` - unit test (node:test) untuk filter live/soundtrack, studioOnly, collection & history
- `node scripts/update-catalog.mjs` - perbarui katalog dari Deezer (+ `--genres-only` untuk backfill genre)
- `node scripts/update-best.mjs` - perbarui metadata 500 album terbaik

## Arsitektur
- `public/catalog.json` (10.234 album/EP, 99 genre, tanpa duplikat), `public/best.json` (Rolling Stone 500, hanya sumber album).
- `scripts/update-catalog.mjs`, `scripts/update-best.mjs`, `scripts/extra-genres.mjs`, `scripts/fallback-sources.mjs` (MusicBrainz + Cover Art Archive + Spotify + iTunes), `scripts/spotify.mjs` (Client Credentials, search, batch album detail), `scripts/enrich-spotify.mjs` (isi `spotifyUrl` dari artis), `scripts/best-source.json`, `.github/workflows/update-catalog.yml` (Senin 02:00 UTC + manual, env `SPOTIFY_CLIENT_ID`/`SPOTIFY_CLIENT_SECRET` dari GitHub Secrets, menjalankan update-catalog → update-best → enrich-spotify).
- `src/App.tsx` - routing `/` (Today) & `/collection`; state album harian, filter genre, koleksi, toggle Studio-only (`side-two:studio-only`, default ON), History album dibuka (`side-two:open-history`, maks 100), undo toast, export/import, offline banner, bottom nav.
- `src/lib/albums.ts` - loader katalog + Rolling Stone, aturan tahun rilis asli, filter genre, pick harian/acak, `isLiveTitle()`/`isSoundtrackTitle()`/`studioOnly()` untuk menyaring versi live/non-studio dan soundtrack dari rekomendasi (EP studio tetap masuk).
- `src/lib/collection.ts` - `side-two:collection`, migrasi kunci lama tanpa menghapus, export/import/merge, daily picks, genre filter, persistensi `side-two:studio-only` & `side-two:open-history`.
- `src/lib/deezer.ts` - pencarian album via proxy `/api/deezer` (Find similar sudah dihapus).
- `src/components/` - `Sheet`, `GenreSheet`, `AddAlbumSheet`, `BottomNav`, `UndoToast`, `CoverArt`, `Brand`, `Icons`, `ErrorBoundary`.
- `src/pages/` - `TodayPage.tsx`, `CollectionPage.tsx`.
- `tests/` - unit test `node:test` (`albums.test.mjs`, `collection.test.mjs`); jalankan `npm.cmd test`.
- `api/deezer.ts` + `netlify/functions/deezer.ts` (dipakai `vite.config.ts` dev/preview & Vercel) dipertahankan.
- Tanpa Spotify API/login.

## Aturan
- Data lama di `localStorage` tidak boleh dihapus; hanya dimigrasikan/dibaca.
- Rahasia di `.env`; jangan commit.
- Perubahan desain mengikuti `DESIGN.md`; teks UI/dates English.
- Setelah perubahan: `npm.cmd run build`, `npm.cmd run lint`, tes alur utama di browser, lalu commit.

## Handoff (sesi v32 - History + Studio only)
- Selesai: filter live di rekomendasi (`isLiveTitle`/`studioOnly`, termasuk live/unplugged/concert/acoustic/session; EP studio tetap masuk); tombol History ikon-only di topbar (mencatat album yang dibuka di Spotify dari For You/Collection/History, `side-two:open-history`, sheet berisi cover/judul/artis/meta + Clear history); toggle Studio only di sheet Genre (default ON, `side-two:studio-only`); badge angka dihapus dari tombol Genre/History; History & Genre sejajar satu baris di topbar; Film/soundtrack filter (soundtrack, OST, score, music from, cast recording) digabung ke toggle Studio only; tombol Reload di update banner didesain ulang (ikon + pill emas); SW `side-two-v63`. Animasi tambahan: cover zoom-in, info album slide-up saat ganti album, ikon Save/Listened pop, ikon Shuffle berputar saat ditekan, chip genre pop, baris sheet masuk bertahap, kartu Collection masuk berurutan (stagger). Fix bug tampilan dobel/bertumpuk setelah ganti genre: key unik (`cover-<id>` / `info-<id>`) di TodayPage agar animasi cover/album-info tidak konflik; SW `side-two-v63`.
- CI: `.github/workflows/ci.yml` menjalankan build + lint + test pada push/PR.
- Belum: tes di HP Android asli (instalasi PWA, tombol back perangkat, offline nyata); run manual GitHub Action; tambahkan GitHub Secrets `SPOTIFY_CLIENT_ID`/`SPOTIFY_CLIENT_SECRET` (gh belum login).

## Handoff (sesi v31 - integrasi Spotify di update database)
- Selesai: `scripts/spotify.mjs` (Client Credentials + .env loader, search album limit max 10, batch `/albums` untuk durasi, rate limit 260ms + retry 429); fallback chain jadi MusicBrainz → Spotify → iTunes; `update-catalog.mjs` mencari album/EP per artis dari Spotify (filter album + EP 4-6 track, hindari compilation), menggabungkan via cocok longgar judul/artis, mengisi `spotifyUrl` entri lama, dan menambah rilis Spotify baru (id `spotify:...`, `deezerId: null`); `update-best.mjs` memakai `spotifyUrl` dari fallback Spotify; `scripts/enrich-spotify.mjs` + `npm run enrich-spotify` untuk melengkapi `spotifyUrl` katalog/best per artis; workflow meneruskan GitHub Secrets `SPOTIFY_CLIENT_ID`/`SPOTIFY_CLIENT_SECRET`; kredensial lokal ada di `.env` (ignored, jangan commit).
- Kuota Spotify (Jan 1 2027): `429 QUOTA_EXCEEDED` dengan `retry-after` ±21 jam setelah ±500 request; `scripts/spotify.mjs` sekarang mendeteksi ini, menyimpan status kuota di memori, dan `enrich-spotify`/`fallback-sources`/`update-catalog` berhenti rapi tanpa menggantung. Enrich baru menghasilkan +47 `spotifyUrl` valid di catalog (7 link hasil pencocokan longgar dibersihkan) dan +13 di best.json (best 491/500 punya link langsung); pencocokan judul Spotify kini hanya exact atau loose edition (tidak lagi prefix sembarang); workflow mingguan kini juga menjalankan `enrich-spotify` dan discovery Spotify memprioritaskan artis yang albumnya belum punya `spotifyUrl`; jalankan `npm.cmd run enrich-spotify` lagi setelah kuota reset atau pakai kredensial aplikasi lain.
- Belum: tes di HP Android asli (instalasi PWA, tombol back perangkat, offline nyata); run manual GitHub Action; tambahkan GitHub Secrets `SPOTIFY_CLIENT_ID`/`SPOTIFY_CLIENT_SECRET` (gh belum login).
- Keputusan: tanggal tidak ditampilkan di UI; update tidak auto-skipWaiting agar user mendapat notifikasi dan memilih Reload; cover tanpa shadow/dekorasi latar; For You tidak boleh di-scroll; Collection bisa di-scroll dengan navbar fixed; album For You selalu berbeda tiap buka (bukan stabil per tanggal lagi).