# Side Two

Satu album atau EP pilihan setiap hari. Buka di Spotify atau tekan Acak lagi untuk melihat album lain.

## Fitur

- Layar utama (`/`): logo + tanggal hari ini, cover besar, judul, artis, tahun rilis, genre, tombol **Buka Spotify** dan **Acak lagi**.
- Bahasa Indonesia, tema terang (`#f7f5f0` / `#14233b`), tanpa navbar, onboarding, Up Next, Like, Queue, Collection, halaman Best/You, atau pop-up.
- Semua alamat lama diarahkan ke `/`.

## Sumber data & tahun

- `public/catalog.json` (katalog Deezer) dan `public/best.json` (Rolling Stone 500 Greatest Albums 2020) digabung sebagai sumber album. Rolling Stone hanya sumber album, bukan halaman.
- Tahun album Rolling Stone memakai tahun rilis asli dataset; tahun album katalog disembunyikan jika ada indikasi remaster/edisi/live/kompilasi/duplikat tahun berbeda atau tidak valid.
- `scripts/update-catalog.mjs` dan `scripts/update-best.mjs` memperbarui data; workflow GitHub Actions jalan tiap Senin dan bisa manual.

## Menjalankan lokal (Windows)

```bash
npm.cmd install
npm.cmd run dev
```

Buka `http://127.0.0.1:5173`. Perintah lain: `npm.cmd run build`, `npm.cmd run lint`, `npm.cmd run preview`.

Service worker `public/sw.js` memakai cache `side-two-v33`; push ke `main` otomatis deploy ke Vercel.