# Side Two — PRD

## Ringkasan
Side Two adalah PWA **album generator**: katalog gabungan album & EP dari Deezer yang dikelompokkan per genre. Beranda menampilkan rekomendasi album hari ini (satu layar, tombol Back & Skip), Cari berisi daftar genre alfabetis + pencarian album/EP, Koleksi menyimpan Antrean dan Rak beserta catatan.

## Layar
- **Beranda** (`/`): rekomendasi album/EP hari ini (deterministik dari tanggal lokal) dengan tombol **Back** dan **Skip**, aksi Buka Spotify, Aku sudah dengar, Ke Antrean. Tidak bisa scroll.
- **Cari** (`/jelajah`): kotak cari album/EP (tanpa hasil artis), daftar **genre alfabetis**; ketuk genre untuk melihat album & EP genre tersebut.
- **Koleksi** (`/koleksi`): tab Antrean & Rak, catatan (Suka/Biasa/Tidak + maks 140), edit catatan, hapus dengan konfirmasi, Bagikan kartu 1080x1920. Tidak ada tombol Cadangan.
- **Detail album**: overlay cover, daftar lagu, Buka Spotify, Ke Antrean/Di Antrean, Aku sudah dengar/Ubah catatan.
- **Catatan**: Suka/Biasa/Tidak, satu kalimat, Simpan ke rak atau Lewati.

## Data
- `public/catalog.json`: katalog gabungan 40 genre, 1.446 album & EP dari Deezer; tiap genre punya album & EP; tiap album/EP punya minimal satu genre.
- `localStorage` `side-two:v2`: `{ version: 2, entries: { [id]: { album, status: 'queued' | 'heard', rating?, note?, addedAt, heardAt? } } }`. Migrasi idempoten dari `side-two:v1` & `side-two:saved-items`; kunci lama tidak dihapus.
- `sessionStorage` `side-two:generator`: riwayat Back/Skip hari ini.

## Teknis
- Vite + React 19 + TypeScript, deploy Vercel. Tanpa server/database baru.
- Proxy `netlify/functions/deezer.ts` (dipakai `api/deezer.ts` & `vite.config.ts`) untuk daftar lagu dan proxy gambar (`dzcdn.net`, `scdn.co`).
- Tidak memakai Spotify API/login; tautan Spotify memakai halaman pencarian Spotify.
- Navbar melayang tiga menu: Beranda, Cari, Koleksi.
