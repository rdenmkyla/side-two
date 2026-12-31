# Side Two - PRD

## Ringkasan
Side Two adalah PWA satu layar berbahasa Indonesia: menampilkan satu album atau EP pilihan setiap hari. Tujuan aplikasi hanya satu: buka aplikasi, lihat album hari ini, lalu buka di Spotify atau acak album lain.

## Layar utama (`/`)
Urutan isi dari atas:
1. Logo dan tanggal hari ini (format Indonesia, mis. Kamis, 31 Desember 2026).
2. Cover besar 1:1.
3. Judul, artis, tahun rilis, dan genre.
4. Tombol utama **Buka Spotify**.
5. Tombol kedua **Acak lagi** (memilih album acak lain; memuat ulang halaman kembali ke album hari ini).

- Tema terang: latar `#f7f5f0`, teks `#14233b`, aksen biru `#27446b` dan emas `#e3b866`.
- Tanpa navbar, onboarding, Up Next, Like, Queue, Collection, halaman Best, halaman You, atau pop-up.
- Semua alamat lama diarahkan ke `/`.
- Tampilan muat di 360x640 tanpa scroll.

## Sumber album & tahun
- Sumber album: `public/catalog.json` (katalog Deezer) + `public/best.json` (Rolling Stone 500 Greatest Albums 2020) yang digabung menjadi satu kumpulan album. Daftar Rolling Stone hanya menjadi sumber album, bukan halaman terpisah.
- Album harian dipilih deterministik dari tanggal lokal.
- Tahun rilis: album dari sumber Rolling Stone memakai tahun rilis asli dari dataset Rolling Stone. Album katalog hanya menampilkan tahun jika tidak ada indikasi remaster/edisi/live/kompilasi/duplikat dengan tahun berbeda dan tahun valid; jika ragu, tahun disembunyikan.

## Teknis
- Vite + React 19 + TypeScript, deploy Vercel. Tanpa login/server baru/database.
- `scripts/update-catalog.mjs`, `scripts/update-best.mjs`, workflow `.github/workflows/update-catalog.yml` (Senin + manual).
- Service worker `side-two-v33`, network-first `catalog.json`, `schedule.json`, `best.json`, halaman offline `public/offline.html`.