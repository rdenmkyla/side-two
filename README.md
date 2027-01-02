# Side Two

Satu album atau EP pilihan setiap hari, plus koleksi pribadi album yang mau didengar dan sudah didengar. UI berbahasa Inggris, tema terang.

## Fitur
- **For You** (`/`): cover besar tanpa shadow; di bawah cover cukup judul, artis, tahun, genre; **Open in Spotify** (tombol utama) + **Previous** dan **Shuffle** ikon di sampingnya (Previous di kiri Shuffle); **Save** dan **Listened** jadi baris kecil di bawah; tombol **Genre** dan ikon **History** di pojok kanan atas (Genre: kotak cari + genre terpilih di depan; 99 genre + All genres, diingat; History: daftar album yang pernah dibuka di Spotify). Toggle **Studio only** di sheet Genre (default ON) menyembunyikan versi live/non-studio dan soundtrack/OST/score; EP studio tetap ikut rekomendasi. Setiap kali app dibuka, album For You dipilih acak berbeda dari album terakhir, melewati album Listened, dan genre dipilih adil dulu agar tidak condong ke genre dominan; setelah Listened lanjut ke album berikutnya dengan **Undo**.
- **Boot & konfirmasi**: animasi boot-up singkat saat app dibuka; popup konfirmasi Cancel/Confirm saat menandai/menghapus **Listened**, **Move**, dan **Remove** album.
- **Collection** (`/collection`): halaman bisa di-scroll (navbar tetap fixed), judul + ikon **+** Add album di kanan, menu **⋯** untuk Export/Import JSON (validasi, merge tanpa menimpa), kotak cari + **Genre** satu baris dengan sheet genre yang sama seperti For You, tabs **Want to listen**/**Listened**, kartu album satu baris (cover, judul, artis · tahun, ikon Spotify, menu **⋯** berisi Move/Remove + Undo).
- Bottom nav hanya **For You** dan **Collection**; data lama di localStorage utuh dan dimigrasikan.
- Saat update tersedia, muncul notifikasi **Update available** di atas dengan tombol **Reload** (bisa ditutup), jadi update tidak perlu uninstall PWA.

## Data
- `public/catalog.json` — 10.234 album/EP (Deezer + fallback MusicBrainz/iTunes), 99 genre, tanpa duplikat.
- `public/best.json` — Rolling Stone 500 (sumber album, bukan halaman).
- Tahun rilis asli dari sumber Rolling Stone; tahun katalog/Deezer disembunyikan jika ragu.
- Banyak entri punya `spotifyUrl` langsung (diisi lewat Spotify API); sisanya memakai link pencarian Spotify.
- `scripts/update-catalog.mjs` (+ `scripts/extra-genres.mjs`), `scripts/update-best.mjs`; GitHub Actions tiap Senin + manual, commit hanya jika berubah dan batal commit jika gagal.

## Menjalankan lokal (Windows)
```bash
npm.cmd install
npm.cmd run dev
```
Perintah lain: `npm.cmd run build`, `npm.cmd run lint`, `npm.cmd run preview`.

Service worker `public/sw.js` memakai cache `side-two-v63` dan network-first untuk `catalog.json` dan `best.json`. Push ke `main` deploy ke Vercel.

## Update database album
Database album ada di `public/catalog.json` (10.234 album/EP, 99 genre) dan `public/best.json` (Rolling Stone 500).
- **Otomatis**: GitHub Actions `.github/workflows/update-catalog.yml` berjalan **setiap Senin 02:00 UTC (09:00 WIB)**.
- **Manual lewat GitHub**: buka https://github.com/rdenmkyla/side-two/actions/workflows/update-catalog.yml → **Run workflow**. Workflow menjalankan `update-catalog.mjs` + `update-best.mjs`, memvalidasi tidak ada entri lama yang hilang/duplikat, lalu commit & push hanya jika berubah; push memicu deploy Vercel.
- **Lokal**: `node scripts/update-catalog.mjs` lalu `node scripts/update-best.mjs`; cek `git diff public/catalog.json public/best.json`, lalu commit & push ke `main`.
- **Spotify**: jika `SPOTIFY_CLIENT_ID` dan `SPOTIFY_CLIENT_SECRET` tersedia (di `.env` lokal atau GitHub Secrets), script update juga mencari album/EP per artis dari Spotify, menambahkan rilisan yang belum ada, dan mengisi `spotifyUrl` langsung pada album yang cocok. Workflow mingguan menjalankan `node scripts/enrich-spotify.mjs` setelah update utama untuk melengkapi link Spotify secara bertahap (prioritas artis yang belum punya link); bisa juga dijalankan manual dengan `npm.cmd run enrich-spotify`. Bila kuota harian Spotify habis (`429 QUOTA_EXCEEDED`), script berhenti dengan rapi dan lanjut memakai fallback lain tanpa menggantung.
- **Fallback**: bila detail Deezer gagal, script memakai **MusicBrainz API + Cover Art Archive**, lalu **Spotify** (jika dikonfigurasi), lalu **iTunes Search API** (gratis tanpa API key; MusicBrainz wajib User-Agent dan ±1 request/detik).