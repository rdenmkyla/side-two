# Side Two

Generator album & EP dari berbagai genre. Buka aplikasi, dapat satu album atau EP hari ini, lalu dengarkan di Spotify. Tidak memutar lagu; semua pemutaran lewat Spotify.

## Fitur

- **Beranda** (`/`): satu layar tanpa scroll berisi logo + tanggal, filter **Semua / Album / EP** (pilihan diingat), cover besar, judul, artis, tahun, Album/EP, genre, satu kalimat alasan dari data katalog, tombol **Buka Spotify**, tombol **Lewati** (acak, tidak mengubah album hari ini), ikon **Sebelumnya**, dan panel bawah **Riwayat 7 hari**.
- Album harian sama sepanjang hari dan berganti besoknya sesuai tanggal lokal. Jadwal tersimpan di `public/schedule.json`; jika tidak tersedia, pilihan deterministik dari tanggal.
- Semua alamat lama (`/jelajah`, `/koleksi`, `/explore`, dll.) diarahkan ke `/`.

## Katalog

`public/catalog.json` berisi 4.225 album & EP dari Deezer (3.588 album, 637 EP) dalam 40 genre alfabetis, dengan `year`, `kind`, `nbTracks`, dan `duration` dari API Deezer. Katalog bertambah otomatis lewat `scripts/update-catalog.mjs` yang mengambil chart per genre, rilis baru, dan album artis yang sudah ada; single dan duplikat dibuang; entri lama dan ID lama dipertahankan. Skrip yang sama membuat `public/schedule.json` (60 hari ke depan, tanpa ulang dalam 365 hari, genre diselingi). GitHub Actions menjalankannya tiap Senin dan bisa dijalankan manual; commit hanya jika ada perubahan.

## Menjalankan lokal

Butuh Node.js dan `npm` (di Windows pakai `npm.cmd`).

```bash
npm.cmd install
npm.cmd run dev
```

Buka `http://127.0.0.1:5173`.

Perintah lain: `npm.cmd run build`, `npm.cmd run lint`, `npm.cmd run preview`, `node scripts/update-catalog.mjs`.

Proxy Deezer lokal ada di `vite.config.ts` (memakai `netlify/functions/deezer.ts`); di Vercel dipakai `api/deezer.ts`.

## Data

Data pengguna di `localStorage` tidak dihapus:

- `side-two:v2` — penyimpanan lama; tetap dimigrasikan idempoten dari `side-two:v1` dan `side-two:saved-items`.
- `side-two:filter` — pilihan filter Semua/Album/EP (diingat). Riwayat 7 hari dihitung dari jadwal/tanggal.
- `sessionStorage` `side-two:generator` — riwayat Sebelumnya/Lewati hari ini.

## Teknologi

- Vite, React 19, TypeScript, CSS murni.
- Font Nunito di-host lokal di `public/fonts/`.
- PWA: `public/manifest.webmanifest`, service worker `public/sw.js` (cache `side-two-v27`, network-first untuk `catalog.json` dan `schedule.json`, cache cadangan), halaman offline `public/offline.html`.
- Deploy Vercel; push ke `main` otomatis deploy.