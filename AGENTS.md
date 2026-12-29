# AGENTS.md â€” Side Two

## Referensi
- Baca `PRD.md` dan `DESIGN.md` sebelum sesi apa pun.
- Brief asli: `side-two-brief.md` (jika berbeda, PRD menang).

## Perintah (Windows)
> Di mesin ini `npm` PowerShell diblokir execution policy. Selalu pakai `npm.cmd`.

- `dev`: `npm.cmd run dev` (buka `http://127.0.0.1:5173`)
- `build`: `npm.cmd run build`
- `lint`: `npm.cmd run lint`
- `test`: build + lint lolos, lalu tes manual alur utama.

## Urutan Fitur (satu fitur per sesi)

### Sesi 1 â€” Login Spotify PKCE + top artists
- [ ] Login Authorization Code with PKCE (tanpa Client Secret), state + code_verifier.
- [ ] Redirect URI default `window.location.origin + "/callback"`.
- [ ] Simpan token di localStorage, refresh otomatis saat expired.
- [ ] Ambil `GET /me/top/artists` dan tampilkan daftar artis teratas (bukti sesi 1).
- Tes: build + lint lolos; login di `http://127.0.0.1:5173` berhasil; `top artists` tampil.
- Commit: `feat: spotify pkce auth and top artists`

### Sesi 2 â€” Rekomendasi (Sesuai Selera & Eksplorasi Genre)
- [ ] Netlify Function proxy Deezer API publik (tanpa API key; tidak ada rahasia di browser).
- [ ] Mode Sesuai Selera: seed -> artis mirip Deezer -> album populer -> cocokkan Spotify search (fallback album artis seed bila artis terkait Deezer kosong).
- [ ] Mode Eksplorasi Genre: pilih genre -> artis kurasi genre -> album populer Deezer -> cocokkan Spotify search.
- [ ] Buang single, album live/kompilasi/soundtrack, album sudah didengar, yang tidak disukai; pilih acak (hanya album studio).
- [ ] Kartu album satu fokus + alasan rekomendasi sesuai `DESIGN.md`.
- Tes: tiap mode menampilkan album + alasan; album yang di-mark heard tidak muncul lagi.
- Commit: `feat: recommendation engine and album card` (sumber diganti Deezer: `refactor: switch recommendation source to deezer`).

### Sesi 3 â€” Aksi album
- [ ] Buka di Spotify (link langsung ke album).
- [ ] Simpan Album, Sudah Pernah Didengar, Suka / Tidak Suka, Ganti Rekomendasi.
- [ ] Update `localStorage` kunci `side-two:v1`.
- [ ] Halaman `/koleksi` menampilkan album tersimpan dengan aksi buka di Spotify dan hapus.
- Tes: aksi tersimpan setelah refresh; Ganti Rekomendasi memberi album berbeda.
- Commit: `feat: album actions and local storage`

### Sesi 4 â€” Kondisi kosong & error
- [ ] Riwayat sedikit -> pilih genre manual.
- [ ] Album tidak ketemu di Spotify -> cari kandidat lain otomatis.
- [ ] Sesi habis -> minta masuk kembali.
- Tes: simulasi tiap kondisi, UI sesuai `DESIGN.md`.
- Commit: `feat: empty and error states`

## Aturan
- Jangan kerjakan fitur di luar PRD. Fitur baru = update PRD dulu dan minta setuju.
- Perubahan desain = update DESIGN.md dulu dan minta setuju.
- Rahasia di `.env` / environment Netlify; `.env` masuk `.gitignore`.
- Jangan pakai endpoint Spotify `recommendations`, `related-artists`, `audio-features`, atau field `genres`.
- Setelah fitur selesai: centang PRD, catat hasil tes di bawah, lalu commit.

## Catatan Tes
- Sesi 1: LULUS - build + lint lolos; login PKCE berhasil, 10 artis teratas tampil (29 Des 2026)
- Sesi 2: [belum]
- Sesi 3: [belum]
- Sesi 4: [belum]
