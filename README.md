# Side Two

Satu album atau EP pilihan setiap hari, plus koleksi pribadi album yang mau didengar dan sudah didengar. UI berbahasa Inggris, tema terang.

## Fitur
- **For You** (`/`): cover besar tanpa shadow; di bawah cover cukup judul, artis, tahun, genre; **Open in Spotify** (tombol utama) + **Previous** dan **Shuffle** ikon di sampingnya (Previous di kiri Shuffle); **Save** dan **Listened** jadi baris kecil di bawah; tombol **Genre** di pojok kanan atas (kotak cari + genre terpilih di depan; 99 genre + All genres, diingat). Setiap kali app dibuka, album For You dipilih acak berbeda dari album terakhir dan melewati album Listened; setelah Listened lanjut ke album berikutnya dengan **Undo**.
- **Collection** (`/collection`): halaman bisa di-scroll (navbar tetap fixed), judul + ikon **+** Add album di kanan, menu **⋯** untuk Export/Import JSON (validasi, merge tanpa menimpa), kotak cari + **Genre** satu baris dengan sheet genre yang sama seperti For You, tabs **Want to listen**/**Listened**, kartu album satu baris (cover, judul, artis · tahun, ikon Spotify, menu **⋯** berisi Move/Remove + Undo).
- Bottom nav hanya **For You** dan **Collection**; data lama di localStorage utuh dan dimigrasikan.
- Saat update tersedia, muncul notifikasi **Update available** di atas dengan tombol **Reload** (bisa ditutup), jadi update tidak perlu uninstall PWA.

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

Service worker `public/sw.js` memakai cache `side-two-v46` dan network-first untuk `catalog.json` dan `best.json`. Push ke `main` deploy ke Vercel.