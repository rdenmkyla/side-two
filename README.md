# Side Two

Satu album atau EP pilihan setiap hari, plus koleksi pribadi album yang mau didengar dan sudah didengar. Semua teks dan tanggal berbahasa Inggris, tema terang.

## Fitur

- **Today** (`/`): tanggal, cover besar, judul, artis, tahun, Album/EP, genre. Tombol **Open in Spotify**, **Shuffle**, **Save**, **Listened**, **Previous**, dan **Genre** (bottom sheet multi-select + All genres, diingat). Album harian stabil untuk tanggal + filter yang sama; Shuffle/daily pick melewati album Listened; setelah Listened lanjut ke album berikutnya dengan **Undo**.
- **Collection** (`/collection`): tab **Want to listen** dan **Listened** (satu album hanya di satu tab), pencarian judul/artis, filter genre, **Add album** (cari Deezer via proxy), **Find similar** (maks 6 album dari artis terkait, genre sama dulu, skip Listened, label "From similar artists", cache), Spotify link, Move, Remove + **Undo**, **Export/Import JSON** (validasi, merge tanpa menimpa).
- Bottom nav hanya Today dan Collection. Data lama di localStorage tetap utuh dan dimigrasikan.

## Data & tahun

- `public/catalog.json` (6.777 album & EP Deezer, 99 genre, tanpa duplikat) dan `public/best.json` (Rolling Stone 500, hanya sumber album).
- Tahun rilis asli untuk album source Rolling Stone; tahun katalog/Deezer disembunyikan jika ragu (remaster/edisi/live/kompilasi/tahun bentrok).
- `scripts/update-catalog.mjs` (dengan `scripts/extra-genres.mjs` untuk 99 genre) dan `scripts/update-best.mjs`; GitHub Actions Senin + manual, commit hanya jika berubah dan tidak commit saat gagal.

## Menjalankan lokal (Windows)

```bash
npm.cmd install
npm.cmd run dev
```

Perintah lain: `npm.cmd run build`, `npm.cmd run lint`, `npm.cmd run preview`.

Service worker `public/sw.js` memakai cache `side-two-v36`. Push ke `main` deploy ke Vercel.