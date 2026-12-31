# AGENTS.md — Side Two

## Referensi
- Baca `PRD.md` dan `DESIGN.md` sebelum sesi apa pun.
- Brief asli: `side-two-brief.md` (jika berbeda, PRD menang).

## Repo & Deploy
- GitHub: <https://github.com/rdenmkyla/side-two> (branch `main`). Push ke `main` otomatis deploy ke Vercel.
- Vercel: <https://side-two-xi.vercel.app> (project `side-two`, terhubung ke repo GitHub; env `VITE_SPOTIFY_CLIENT_ID` ada di Production).
- Deploy manual bila perlu: `npx vercel --prod` (butuh login `vercel login`).
## Perintah (Windows)
> Di mesin ini `npm` PowerShell diblokir execution policy. Selalu pakai `npm.cmd`.

- `dev`: `npm.cmd run dev` (buka `http://127.0.0.1:5173`)
- `build`: `npm.cmd run build`
- `lint`: `npm.cmd run lint`
- `test`: build + lint lolos, lalu tes manual alur utama.

## Urutan Fitur (satu fitur per sesi)

### Sesi 1 — Login Spotify PKCE + top artists
- [x] Login Authorization Code with PKCE (tanpa Client Secret), state + code_verifier.
- [x] Redirect URI default `window.location.origin + "/callback"`.
- [x] Simpan token di localStorage, refresh otomatis saat expired.
- [x] Ambil `GET /me/top/artists` dan tampilkan daftar artis teratas (bukti sesi 1).
- Tes: build + lint lolos; login di `http://127.0.0.1:5173` berhasil; `top artists` tampil.
- Commit: `feat: spotify pkce auth and top artists`

### Sesi 2 — Rekomendasi (Sesuai Selera & Eksplorasi Genre)
- [x] Netlify Function proxy Deezer API publik (tanpa API key; tidak ada rahasia di browser).
- [x] Mode Sesuai Selera: seed -> artis mirip Deezer -> album populer -> cocokkan Spotify search (fallback album artis seed bila artis terkait Deezer kosong).
- [x] Mode Eksplorasi Genre: pilih genre -> artis kurasi genre -> album populer Deezer -> cocokkan Spotify search.
- [x] Buang single, album live/kompilasi/soundtrack, album sudah didengar, yang tidak disukai; pilih acak (hanya album studio).
- [x] Kartu album satu fokus + alasan rekomendasi sesuai `DESIGN.md`.
- Tes: tiap mode menampilkan album + alasan; album yang di-mark heard tidak muncul lagi.
- Commit: `feat: recommendation engine and album card` (sumber diganti Deezer: `refactor: switch recommendation source to deezer`).

### Sesi 3 — Aksi album
- [x] Buka di Spotify (link langsung ke album).
- [x] Simpan Album, Sudah Pernah Didengar, Suka / Tidak Suka, Ganti Rekomendasi.
- [x] Update `localStorage` kunci `side-two:v1`.
- [x] Halaman `/koleksi` menampilkan album tersimpan dengan aksi buka di Spotify dan hapus.
- Tes: aksi tersimpan setelah refresh; Ganti Rekomendasi memberi album berbeda.
- Commit: `feat: album actions and local storage`

### Sesi 4 — Kondisi kosong & error
- [x] Riwayat sedikit -> pilih genre manual.
- [x] Album tidak ketemu di Spotify -> cari kandidat lain otomatis.
- [x] Sesi habis -> minta masuk kembali.
- Tes: simulasi tiap kondisi, UI sesuai `DESIGN.md`.
- Commit: `feat: empty and error states`

## Aturan
- Jangan kerjakan fitur di luar PRD. Fitur baru = update PRD dulu dan minta setuju.
- Perubahan desain = update DESIGN.md dulu dan minta setuju.
- Rahasia di `.env` / environment Vercel; `.env` masuk `.gitignore`.
- Jangan pakai endpoint Spotify `recommendations`, `related-artists`, `audio-features`, atau field `genres`.
- Setelah fitur selesai: centang PRD, catat hasil tes di bawah, lalu commit.

## Catatan Tes
- Sesi 1: LULUS - build + lint lolos; login PKCE berhasil, 10 artis teratas tampil (29 Des 2026)
- Sesi 2: LULUS - build + lint lolos; rekomendasi Sesuai Selera & Eksplorasi Genre tampil dengan alasan (commit 3f52f66, d0da02f, 9567434)
- Sesi 3: LULUS - build + lint lolos; aksi album tersimpan di `localStorage` dan tampil di `/koleksi` (commit 060aa25)
- Sesi 4: LULUS - build + lint lolos; kondisi kosong, sesi habis, dan album tidak ketemu ditangani (commit 94bfd90)
- PWA + deploy Vercel: build + lint lolos; `index.html` dipulihkan, manifest + service worker + ikon masuk `dist/` (30 Des 2026)

### Sesi 5 — Redesign pastel (referensi Dribbble "Sonora") + penyederhanaan UI (30 Des 2026)
- [x] Tema baru: latar gradasi pastel per layar (biru login, pink album, lavender koleksi), vinyl hero dengan sampul di tengah, pill hitam, tombol bulat putih, kartu alasan floating, logo squircle pink-ungu. Lihat `DESIGN.md`.
- [x] Alur baru: setelah login langsung tampil 1 album (auto dari artis teratas); seed/mode pindah ke bottom sheet "Ubah selera"; tombol Suka/Tidak Suka/Sudah Didengar/Muat ulang/Dengarkan lagi/swipe dihapus dari UI.
- [x] `SetupPanel.tsx` dihapus, diganti `TasteSheet.tsx`; komponen baru `Icons.tsx`, `Brand.tsx`.
- [x] `public/sw.js` CACHE_NAME dinaikkan ke `side-two-v3`; `theme-color` index.html jadi `#f5f2ec`.
- Tes: lint + build lolos (exit 0); preview statis 4 layar dicek visual.
- Verifikasi production + fix sesi habis (31 Des 2026): Home tanpa scroll (`scrollH === innerHeight`) + efek melar, halaman cari (1 tombol X, histori campuran, "Musisi serupa"), mock login Rekomendasi 3 shelf tanpa duplikat + "Lebih banyak" → detail shelf, sesi kedaluwarsa di Rekomendasi menampilkan prompt masuk kembali (commit `051b1b7`).
- Perubahan UI (31 Des 2026): Beranda frame pas cover + tombol "Selanjutnya" + tetap 1 layar (`scrollH === innerHeight`); Rekomendasi kembali ke kartu satu kolom (cover kiri 104px, judul–artis rapat 2px, label "Karena kamu mendengarkan X."); Jelajah tanpa "Rekomendasi musisi"; kotak cari naik beranimasi (`search-rise`) + fokus input otomatis; tombol back sejajar dengan kotak cari; build + lint lolos, tes production lolos (commit `31358d4`).
- Rancangan ulang Beranda + Rekomendasi panjang (31 Des 2026): Beranda kartu di tengah dengan cover mengikuti tinggi layar (221px di iPhone SE, 309px di 390x844, tanpa gap kiri-kanan di dalam kartu), baris atas Rolling Stone 500 + tanggal, judul satu baris, tombol "Selanjutnya", tetap 1 layar (`scrollH === innerHeight`); Rekomendasi diperbanyak (hingga 5 kelompok × 6 kartu; mock 24 kartu ≈ 10× tinggi layar) + tombol refresh bulat melayang kanan bawah (spinner saat memuat, toast "Rekomendasi diperbarui"); build + lint lolos (commit `6fbb754`).
- Perbaikan UX (31 Des 2026): kotak cari tidak meluber (tambah `min-width:0`; di 360px field kiri 78/kanan 340, back & field centerY 97), gestur swipe cover Beranda dihapus (hanya tombol; pointer swipe tidak mengubah album, tanpa badge), navbar tiap ketukan langsung ke halaman utama lewat `key` + nonce (pencarian/detail musisi ter-reset walau menekan tab yang sama), viewport `interactive-widget=resizes-content`; build + lint lolos, tes production lolos (commit `5522b68`).
