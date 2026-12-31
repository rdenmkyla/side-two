# Side Two

Satu album atau EP pilihan setiap hari, plus koleksi pribadi album yang mau didengar dan sudah didengar. UI berbahasa Inggris, tema terang.

## Fitur
- **For You** (`/`): cover besar dengan badge **Daily pick** + kartu sleeve bertumpuk + garis aksen emas di bawah judul, judul, artis, tahun, Album/EP, genre; tanpa teks tanggal; tombol **Open in Spotify**, **Previous**, **Shuffle**, **Save**, **Listened**; tombol **Reload** dan **Genre** di pojok kanan atas (99 genre + All genres, diingat). Album harian stabil untuk tanggal + filter yang sama; Shuffle/daily pick melewati album Listened; setelah Listened lanjut ke album berikutnya dengan **Undo**.
- **Collection** (`/collection`): tab **Want to listen** dan **Listened**, cari judul/artis, filter genre, **Add album** (cari Deezer via proxy), **Find similar** (maks 6 album dari artis terkait, genre sama dulu, skip Listened, cache), Spotify link, Move, Remove + **Undo**, **Export/Import JSON** (validasi, merge tanpa menimpa).
- Bottom nav hanya **For You** dan **Collection**; data lama di localStorage utuh dan dimigrasikan.
- Tombol **Reload** di topbar memeriksa update service worker lalu memuat ulang app, jadi update tidak perlu uninstall PWA.

## Data
- `public/catalog.json` — 6.777 album/EP Deezer, 99 genre, tanpa duplikat.
- `public/best.json` — Rolling Stone 500 (sumber album, bukan halaman).
- Tahun rilis asli dari sumber Rolling Stone; tahun katalog/Deezer disembunyikan jika ragu.
- `scripts/update-catalog.mjs` (+ `scripts/extra-genres.mjs`), `scripts/update-best.mjs`; GitHub Actions tiap Senin + manual, commit hanya jika berubah dan batal commit jika gagal.

## Menjalankan lokal (Windows)
```bash
npm.cmd install
npm.cmd run dev
```
Perintah lain: `npm.cmd run build`, `npm.cmd run lint`, `npm.cmd run preview`.

Service worker `public/sw.js` memakai cache `side-two-v40` dan network-first untuk `catalog.json` dan `best.json`. Push ke `main` deploy ke Vercel.