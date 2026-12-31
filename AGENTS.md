# AGENTS.md — Side Two (v2)

## Referensi
- Baca `RENCANA.md`, `PRD.md`, dan `DESIGN.md` sebelum sesi apa pun. Jika bentrok, `RENCANA.md` menang.
- Brief asli: `side-two-brief.md` (jika berbeda, PRD/RENCANA menang).

## Repo & Deploy
- GitHub: <https://github.com/rdenmkyla/side-two> (branch `main`; kerja fitur v2 di branch `v2`, merge ke `main` hanya di Fase 8).
- Push ke `main` otomatis deploy ke Vercel: <https://side-two-xi.vercel.app> (project `side-two`, env `VITE_SPOTIFY_CLIENT_ID` ada di Production).
- Deploy manual bila perlu: `npx vercel --prod` (butuh login `vercel login`).

## Perintah (Windows)
> Di mesin ini `npm` PowerShell diblokir execution policy. Selalu pakai `npm.cmd`.

- `dev`: `npm.cmd run dev` (buka `http://127.0.0.1:5173`)
- `build`: `npm.cmd run build`
- `lint`: `npm.cmd run lint`
- `preview`: `npm.cmd run preview`
- Tes manual: build + lint lolos, lalu cek alur utama di browser lokal/production.

## Aturan
- Kerjakan fase 1–8 `RENCANA.md` berurutan; jangan tambah fitur di luar file itu.
- Tanpa server/database baru; data pengguna di browser.
- Jangan pakai endpoint Spotify `recommendations`, `related-artists`, `audio-features`, atau field `genres`.
- Proxy `netlify/functions/deezer.ts`, `api/deezer.ts`, `vite.config.ts` jangan dihapus.
- Rahasia di `.env` / environment Vercel; `.env` masuk `.gitignore`.
- Data lama (`side-two:v1`, `side-two:saved-items`) tidak boleh dihapus; kunci baru `side-two:v2`.
- Perubahan desain mengikuti `DESIGN.md`.
- Akhir tiap fase: build, lint, tes manual, centang `RENCANA.md`, commit, lapor singkat.

## Catatan Tes
- (arsip v1) Sesi 1–4, PWA, redesign Sonora, verifikasi production, fix sesi habis, kotak cari, navbar reset: lihat riwayat git branch `main` hingga commit `5c57623`.
- Fase 2 LULUS (31 Des 2026): `side-two:v2` + `migrateLegacy()` idempoten; tes lokal dengan data contoh v1 (`sp:abc` queued+like, `dz:123` queued+dislike, `sp:def` heard+like, `no-detail-xyz` tetap di kunci lama) — muat ulang kedua tetap 3 entri, kunci lama utuh; build + lint lolos (commit fase 2).
- Fase 3 LULUS (31 Des 2026): navbar 3 menu (Hari ini, Cari, Koleksi); `/rekomendasi` & `/dengaran` dialihkan ke `/`; `RekomendasiPage`, `BootSplash`, `TasteSheet`, `AlbumView`, `lib/recommend`, `lib/active` dihapus; tes lokal route + judul + redirect lolos; build + lint lolos (commit fase 3).
- Fase 4 LULUS (31 Des 2026): Hari ini memilih album dari `curatedIndexForDate` (lokal), melewati yang berstatus heard, pesan saat habis; 50 `reason` ditambahkan (`DAFTAR_ALASAN.md` untuk dicek pemilik); tes lokal: reload tidak mengganti album, `curatedAlbumAt` beda hari beda album, tahun dari proxy (`album-lookup` fallback detail), detail album + history back menutup overlay lebih dulu; font Nunito lokal; build + lint lolos (commit fase 4).
- Fase 5 LULUS (31 Des 2026): Cari musisi (search-artists), proxy `artist-page` (top album studio populer, semua album/EP urut tanggal terbaru, 2 musisi mirip), label "Mirip dengan {artis}", tombol "Lihat semua album", "Dari dengaranmu" maks 3 artis Spotify (mock login); tes lokal: skeleton saat lambat, error + Coba lagi, offline, kosong, hasil, chip mengisi pencarian, history back menutup daftar album lalu halaman musisi lalu kembali ke hasil; build + lint lolos (commit fase 5).
- Fase 6 LULUS (31 Des 2026): `NoteSheet` (Suka/Biasa/Tidak, catatan maks 140, Lewati); "Aku sudah dengar" membuka Catatan di Hari ini/Cari/Koleksi; "Buka Spotify" tidak mengubah status; Koleksi tab Antrean & Rak, ubah catatan, hapus dengan konfirmasi inline + Urungkan; tes lokal: simpan catatan (Suka → Ubah ke Tidak), skip tersedia, hapus/batal/undo, data bertahan setelah reload; build + lint lolos (commit fase 6).
- Fase 7 LULUS (31 Des 2026): `ShareSheet` + `drawShareCard` kanvas 1080x1920 (cover, judul, artis, catatan, logo); proxy `image` hanya `dzcdn.net`/`scdn.co` (tes domain lain 400 BAD_IMAGE_URL, dzcdn dataUrl ok), fallback CORS; Simpan gambar via unduh PNG (`side-two-ok-computer.png`) dan Web Share bila didukung; Ekspor/Impor JSON di Koleksi (validasi `isExportPayload`, file invalid ditolak, gabung tanpa menimpa: catatan lama tetap, entri baru masuk, hapus data lalu impor kembali utuh); build + lint lolos (commit fase 7).
- Fase 8 LULUS (31 Des 2026): SW `side-two-v25` (font Nunito + screenshot), manifest (shortcuts Hari ini/Cari/Koleksi, screenshot 450x975), offline.html (Nunito, tombol Buka Koleksi), README.md; audit CSS (font 14/16/20/28, jarak skala 4-32, ikon garis, fallback cover), tes lokal 360/390/1280 tanpa overflow, target sentuh >=44px, back Android menutup detail/catatan/kartu bagikan, posisi gulir & hasil cari pulih, URL authorize PKCE valid, pesan daftar habis; build + lint lolos. Belum diuji di HP asli: install PWA, login Spotify asli, Web Share (hanya pemilik). Merge v2 -> main dan cek Vercel.
- Rilis v2 ke `main` (31 Des 2026): merge `v2` -> `main` commit `da02902`, deployment Vercel READY; verifikasi production: Hari ini tampil (Nunito, tahun 2015, alasan), redirect `/rekomendasi` -> `/`, Cari pencarian Radiohead jalan, Koleksi Antrean/Rak + Cadangan tampil, API image domain lain 400, SW `side-two-v25` + manifest baru (shortcut Hari ini/Cari/Koleksi, screenshot 450x975), offline.html 200. Belum diuji di HP asli: install PWA, login Spotify asli, Web Share (hanya pemilik).
- Perbaikan UX (31 Des 2026): tombol utama & sekunder Hari ini terlihat penuh di 360x780 (spacing dipadatkan, `secondaryBottom 703 <= navTop 707`), label antrean jadi "Ke Antrean"/"Di Antrean", petunjuk "Lihat detail" di kartu Cari, tombol Masuk di Cari & Koleksi, tombol "Simpan ke rak" nonaktif saat catatan/penilaian kosong, focus trap di NoteSheet/ShareSheet, cache `side-two:today-cache` untuk offline, dedupe nama hasil pencarian musisi, filter remix/reissue di "Lihat semua album" (Radiohead 15 album tanpa KID A MNESIA/OKNOTOK/Disk 2/TKOL RMX); perbaikan `useOverlayBack` (token stabil) agar detail yang ditutup tidak ikut menutup halaman musisi; build + lint lolos.
