# PRD: Side Two

## Ringkasan
Side Two adalah PWA album/EP generator pribadi: satu album untuk hari ini di halaman Today dan koleksi pribadi di halaman Collection (mau didengar dan sudah didengar). Tanpa login; data koleksi disimpan lokal dan pengambilan data eksternal memakai proxy Deezer yang sudah ada.

## Pengguna & Masalah
- Pengguna: orang yang ingin rekomendasi satu album per hari tanpa ribet memilih, lalu menyimpan album untuk didengar nanti.
- Masalah: katalog besar membuat bingung memilih; ingin satu album hari ini, bisa mengacak, simpan, dan menandai sudah didengar.
- Sukses: pengguna bisa membuka Spotify dari Today, menyimpan/menandai album dengan Undo, dan mengelola koleksi (cari, filter genre, pindah tab, hapus, tambah dari Deezer, cari kemiripan, export/import) tanpa kehilangan data lama.

## Fitur Wajib
- [x] For You (`/`) menampilkan cover besar tanpa shadow/dekorasi latar; di bawah cover cukup judul, artis, tahun (disembunyikan jika tidak yakin), genre (tanpa Album/EP dan tanpa tanggal); **Open in Spotify** tetap tombol utama dengan **Previous** dan **Shuffle** ikon saja di sampingnya (Previous di kiri Shuffle); **Save** dan **Listened** jadi baris kecil di bawah; tombol **Genre** dan tombol **History** (ikon) di pojok kanan atas — muat di 360x640 tanpa scroll (layar For You tidak bisa digeser) dan tanpa tumpang tindih; **History** menyimpan album yang pernah dibuka di Spotify (`side-two:open-history`, maks 100). Toggle **Studio only** di sheet Genre (default ON, `side-two:studio-only`) menyembunyikan versi live/non-studio (live, unplugged, concert, acoustic, session, dll) dan soundtrack/OST/score sementara EP studio tetap masuk rekomendasi.
- [x] Filter multi-genre (99 genre + **All genres**) di bottom sheet dengan kotak cari di atas dan genre terpilih tampil paling depan, pilihan diingat (`side-two:today-genres`); setiap kali app dibuka, album For You dipilih acak berbeda dari album terakhir yang tampil (kecuali hanya tersisa satu album), melewati album Listened, dan **genre dipilih adil/uniform dulu** agar rekomendasi tidak condong ke genre dominan (menghindari genre yang sama berturut-turut bila ada pilihan lain); album & genre terakhir disimpan di `side-two:last-picks` dan `side-two:last-genres`.
- [x] Shuffle dan pick For You melewati album berstatus Listened; setelah Listened langsung ke album berikutnya dengan **Undo**.
- [x] Animasi boot-up singkat saat app dibuka (logo Side Two masuk, tagline, progress bar emas, lalu fade out) dan popup konfirmasi (Cancel/Confirm) untuk keputusan penting: **Listened** (tandai/hapus), **Move**, dan **Remove** album.
- [x] Collection: bottom nav hanya **For You** dan **Collection** (navbar fixed; halaman Collection bisa di-scroll untuk daftar album yang banyak); tanpa tulisan "Your Library"; **Add album** ikon **+** di kanan judul; **Export/Import** di menu **⋯**; kotak cari dan tombol **Genre** satu baris; filter Genre Collection memakai daftar & perilaku yang sama dengan For You (99 genre + All genres, kotak cari, terpilih di depan); tab **Want to listen** dan **Listened**; kartu album satu baris (cover, judul, artis · tahun, ikon Spotify, menu **⋯** berisi Move dan Remove dengan Undo).
- [x] Pencarian judul/artis + filter genre di Collection; empty state per tab dan saat pencarian kosong.
- [x] **Add album**: cari album/EP di Deezer lewat proxy (judul/artis), tambahkan ke Want to listen atau Listened.
- [x] Export/Import JSON: validasi ketat, merge tanpa menimpa data yang ada, file tidak valid ditolak dengan pesan; Undo setelah import.
- [x] Migrasi aman data lama (`side-two:profile`, `side-two:v2`, `side-two:saved-items`, `side-two:search-history`, `side-two:v1`) ke `side-two:collection` tanpa menghapus kunci lama.
- [x] PWA installable, Today + Collection + data tetap jalan offline; service worker `side-two-v59`; saat ada update, notifikasi **Update available** muncul di atas dengan tombol **Reload** (dan bisa ditutup) agar update tidak perlu uninstall.
- [x] Katalog 10.234 album/EP tanpa duplikat, 99 genre (semua terisi); tahun rilis asli untuk sumber Rolling Stone, tahun lain disembunyikan jika ragu; GitHub Action berjalan setiap Senin 02:00 UTC (09:00 WIB) dan bisa manual (Actions → Update catalog → Run workflow) menambah rilis & artis baru dari Deezer + Spotify (bila kredensial tersedia) tanpa menghapus entri lama, melengkapi link album langsung Spotify, dengan fallback MusicBrainz + iTunes bila Deezer gagal; langkah `enrich-spotify` juga dijalankan mingguan untuk melengkapi link album langsung secara bertahap, commit hanya jika berubah dan tidak commit saat gagal.

## Bukan Cakupan
- Login/akun, database/server baru, Spotify API/OAuth, halaman Best/You/Onboarding, Like/Up Next, Find similar, navbar lebih dari For You/Collection, jadwal album harian statis (`schedule.json` sudah dihapus).

## Data & Halaman
- Halaman: `/` (For You), `/collection` (Collection).
- `public/catalog.json` (10.234 album/EP, 99 genre), `public/best.json` (Rolling Stone 500 sebagai sumber album).
- localStorage: `side-two:collection` (want/listened), `side-two:today-genres`, `side-two:last-picks`, `side-two:last-genres`, `side-two:studio-only`, `side-two:open-history`; kunci lama tidak dihapus (termasuk `side-two:daily-picks` dan `side-two:similar-cache` lama yang dibiarkan).

## Stack & Perintah
- Stack: Vite, React 19, TypeScript, CSS murni, Vercel, proxy `netlify/functions/deezer.ts` (dipakai `api/deezer.ts` & `vite.config.ts`).
- Dev: `npm.cmd run dev`
- Build: `npm.cmd run build`
- Lint: `npm.cmd run lint`
- Update data: `node scripts/update-catalog.mjs` / `node scripts/update-best.mjs`

## Struktur Proyek
- `src/App.tsx` — routing, state album harian/filter/koleksi, undo, export/import, SW & offline.
- `src/pages/` — `TodayPage.tsx`, `CollectionPage.tsx`.
- `src/lib/` — `albums.ts`, `collection.ts`, `deezer.ts` (pencarian album), `useBack.ts`.
- `src/components/` — `Sheet`, `GenreSheet`, `AddAlbumSheet`, `BottomNav`, `UndoToast`, `CoverArt`, `Brand`, `Icons`, `ErrorBoundary`.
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
- Tes browser (Playwright) alur utama: For You 360x640 tanpa scroll, album berbeda setiap buka, filter genre & persistensi, Save/Listened/Undo, Collection scroll + tab/search/filter/move/remove/Undo, Add album, Export/Import + validasi, migrasi data lama, offline For You/Collection.
- Tes manual: buka Today, pilih Genre, Save, Listened, buka Collection, Export, Import.

## Batasan
- Selalu: pertahankan data lama di localStorage; hormati rate limit Deezer; teks UI English; target sentuh >= 44px; jarak layar seragam 16px; satu gaya sudut tombol (radius 14px).
- Tanya dulu: menambah halaman/nav baru, mengubah skema data yang menghapus data lama.
- Jangan pernah: commit rahasia `.env`, menghapus kunci localStorage lama, menambah gradient/glassmorphism.

## Asumsi
- Pengguna memakai browser modern (Chrome/Android) dengan localStorage dan service worker.
- Proxy Deezer production berjalan di Vercel `/api/deezer`.
- Background cream `#f7f5f0` dipertahankan sesuai identitas awal meski anti-slop menyarankan cream tidak dipakai karena refleks.

## Pertanyaan Terbuka
- Tidak ada; lingkup saat ini sudah final.