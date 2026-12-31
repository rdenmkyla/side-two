# Side Two

Generator album & EP dari berbagai genre. Temukan album, dengarkan di Spotify, dan catat kesanmu. Tidak memutar lagu; semua pemutaran lewat Spotify.

## Fitur

- **Beranda** (`/`): rekomendasi album/EP hari ini (satu layar tanpa scroll) dengan tombol **Back** dan **Skip**, ditambah Buka Spotify, Aku sudah dengar, dan Ke Antrean.
- **Cari** (`/jelajah`): daftar **genre alfabetis** (40 genre) + pencarian **album & EP** (tanpa halaman artis). Klik genre untuk melihat album & EP di genre tersebut.
- **Koleksi** (`/koleksi`): tab Antrean dan Rak, catatan (Suka/Biasa/Tidak + satu kalimat), edit catatan, hapus dengan konfirmasi, dan kartu bagikan 1080x1920 (Simpan gambar / Web Share).
- Navbar melayang dengan tiga menu: Beranda, Cari, Koleksi.

## Katalog

`public/catalog.json` berisi katalog gabungan album & EP dari Deezer: **40 genre alfabetis**, **1.446 album & EP** (1.143 album, 303 EP). Setiap genre memiliki album dan EP; setiap album/EP memiliki minimal satu genre. Katalog diambil dari Deezer (pencarian album per artis kurasi genre) dengan filter judul non-studio/remix/reissue. Data ini statis di repo sehingga pencarian dan generator berjalan instan.

## Menjalankan lokal

Butuh Node.js dan `npm` (di Windows pakai `npm.cmd`).

```bash
npm.cmd install
npm.cmd run dev
```

Buka `http://127.0.0.1:5173`.

Perintah lain: `npm.cmd run build`, `npm.cmd run lint`, `npm.cmd run preview`.

Proxy Deezer untuk pengembangan lokal ada di `vite.config.ts` (memakai `netlify/functions/deezer.ts`); di Vercel dipakai `api/deezer.ts`. Dipakai untuk daftar lagu di Detail album dan proxy gambar kartu bagikan.

## Data

Semua data pengguna ada di `localStorage`:

- `side-two:v2` — datanya `{ version: 2, entries: { [id]: { album, status: 'queued' | 'heard', rating?, note?, addedAt, heardAt? } } }`.
- `side-two:generator` (sessionStorage) — riwayat Back/Skip generator hari ini.
- `side-two:v1` dan `side-two:saved-items` — kunci lama; dimigrasikan otomatis ke `side-two:v2` saat aplikasi dibuka (idempoten, kunci lama tidak dihapus).

## Teknologi

- Vite, React 19, TypeScript, CSS murni.
- Font Nunito di-host lokal di `public/fonts/`.
- PWA: `public/manifest.webmanifest`, service worker `public/sw.js` (cache `side-two-v26`), halaman offline `public/offline.html`.
- Deploy Vercel; push ke `main` otomatis deploy.
