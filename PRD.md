# PRD: Side Two

## Ringkasan
Side Two adalah PWA album/EP generator pribadi: satu album untuk hari ini di halaman Today dan koleksi pribadi di halaman Collection (mau didengar dan sudah didengar). Tanpa login; data koleksi disimpan lokal dan pengambilan data eksternal memakai proxy Deezer yang sudah ada.

## Pengguna & Masalah
- Pengguna: orang yang ingin rekomendasi satu album per hari tanpa ribet memilih, lalu menyimpan album untuk didengar nanti.
- Masalah: katalog besar membuat bingung memilih; ingin satu album hari ini, bisa mengacak, simpan, dan menandai sudah didengar.
- Sukses: pengguna bisa membuka Spotify dari Today, menyimpan/menandai album dengan Undo, dan mengelola koleksi (cari, filter genre, pindah tab, hapus, tambah dari Deezer, cari kemiripan, export/import) tanpa kehilangan data lama.

## Fitur Wajib
- [x] For You (`/`) menampilkan cover besar dengan badge **Daily pick** + kartu sleeve bertumpuk + garis aksen emas di bawah judul, judul, artis, tahun (disembunyikan jika tidak yakin), Album/EP, genre; tanpa teks tanggal; tombol **Open in Spotify** utama dan **Previous, Shuffle, Save, Listened** di baris aksi bawah; tombol **Reload** dan **Genre** di pojok kanan atas — muat di 360x640 tanpa scroll dan tanpa tumpang tindih.
- [x] Filter multi-genre (99 genre + **All genres**) di bottom sheet, pilihan diingat (`side-two:today-genres`); album harian stabil untuk tanggal + filter yang sama meski katalog berubah (`side-two:daily-picks`).
- [x] Shuffle dan pick harian melewati album berstatus Listened; setelah Listened langsung ke album berikutnya dengan **Undo**.
- [x] Collection: bottom nav hanya **For You** dan **Collection**; tab **Want to listen** dan **Listened** (satu album hanya di satu tab); baris berisi cover kecil, judul, artis, tahun, tombol Spotify, **Move**, **Remove** dengan Undo, dan **Find similar**.
- [x] Pencarian judul/artis + filter genre di Collection; empty state per tab dan saat pencarian kosong.
- [x] **Add album**: cari album/EP di Deezer lewat proxy (judul/artis), tambahkan ke Want to listen atau Listened.
- [x] **Find similar**: maksimal 6 album/EP dari related artists Deezer, genre sama didahulukan, album Listened dilewati, label **From similar artists**, hasil di-cache di `side-two:similar-cache`.
- [x] Export/Import JSON: validasi ketat, merge tanpa menimpa data yang ada, file tidak valid ditolak dengan pesan; Undo setelah import.
- [x] Migrasi aman data lama (`side-two:profile`, `side-two:v2`, `side-two:saved-items`, `side-two:search-history`, `side-two:v1`) ke `side-two:collection` tanpa menghapus kunci lama.
- [x] PWA installable, Today + Collection + data tetap jalan offline; service worker `side-two-v40`; tombol **Reload** di topbar memeriksa update service worker lalu memuat ulang app tanpa uninstall.
- [x] Katalog 6.777 album/EP tanpa duplikat, 99 genre (semua terisi); tahun rilis asli untuk sumber Rolling Stone, tahun lain disembunyikan jika ragu; GitHub Action mingguan/manual menambah rilis & artis baru dari Deezer tanpa menghapus entri lama, commit hanya jika berubah dan tidak commit saat gagal.

## Bukan Cakupan
- Login/akun, database/server baru, Spotify API/OAuth, halaman Best/You/Onboarding, Like/Up Next, navbar lebih dari For You/Collection, jadwal album harian statis (`schedule.json` sudah dihapus).

## Data & Halaman
- Halaman: `/` (For You), `/collection` (Collection).
- `public/catalog.json` (6.777 album/EP, 99 genre), `public/best.json` (Rolling Stone 500 sebagai sumber album).
- localStorage: `side-two:collection` (want/listened), `side-two:today-genres`, `side-two:daily-picks`, `side-two:similar-cache`; kunci lama tidak dihapus.

## Stack & Perintah
- Stack: Vite, React 19, TypeScript, CSS murni, Vercel, proxy `netlify/functions/deezer.ts` (dipakai `api/deezer.ts` & `vite.config.ts`).
- Dev: `npm.cmd run dev`
- Build: `npm.cmd run build`
- Lint: `npm.cmd run lint`
- Update data: `node scripts/update-catalog.mjs` / `node scripts/update-best.mjs`

## Struktur Proyek
- `src/App.tsx` — routing, state album harian/filter/koleksi, undo, export/import, SW & offline.
- `src/pages/` — `TodayPage.tsx`, `CollectionPage.tsx`.
- `src/lib/` — `albums.ts`, `collection.ts`, `deezer.ts`, `useBack.ts`.
- `src/components/` — `Sheet`, `GenreSheet`, `AddAlbumSheet`, `SimilarSheet`, `BottomNav`, `UndoToast`, `CoverArt`, `Brand`, `Icons`, `ErrorBoundary`.
- `scripts/` — `update-catalog.mjs`, `extra-genres.mjs`, `update-best.mjs`, `best-source.json`.
- `public/` — `catalog.json`, `best.json`, `sw.js`, `manifest.webmanifest`, `offline.html`, ikon & font.

## Gaya Kode
```ts
// src/lib/albums.ts - tahun dianggap tidak yakin jika judul mengandung remaster/edisi/live/kompilasi
album.yearUncertain = titleConflict || duplicateYears || suspiciousTitle
```
- TypeScript strict, komponen fungsi React, helper murni di `src/lib`, nama file PascalCase untuk komponen dan camelCase untuk lib.

## Strategi Tes
- `npm.cmd run build` + `npm.cmd run lint` wajib lolos.
- Tes browser (Playwright) alur utama: Today 360x640 tanpa scroll, filter genre & persistensi, Save/Listened/Undo, Collection tab/search/filter/move/remove/Undo, Add album, Find similar + cache, Export/Import + validasi, migrasi data lama, offline Today/Collection.
- Tes manual: buka Today, pilih Genre, Save, Listened, buka Collection, Export, Import.

## Batasan
- Selalu: pertahankan data lama di localStorage; hormati rate limit Deezer; teks UI & tanggal English; target sentuh >= 44px.
- Tanya dulu: menambah halaman/nav baru, mengubah skema data yang menghapus data lama.
- Jangan pernah: commit rahasia `.env`, menghapus kunci localStorage lama, menambah gradient/glassmorphism.

## Asumsi
- Pengguna memakai browser modern (Chrome/Android) dengan localStorage dan service worker.
- Proxy Deezer production berjalan di Vercel `/api/deezer`.
- Background cream `#f7f5f0` dipertahankan sesuai identitas awal meski anti-slop menyarankan cream tidak dipakai karena refleks.

## Pertanyaan Terbuka
- Tidak ada; lingkup saat ini sudah final.