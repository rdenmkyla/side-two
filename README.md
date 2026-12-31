# Side Two

PWA pribadi untuk menemukan album, mendengarkannya di Spotify, dan mencatat kesanmu. Tidak memutar lagu; semua pemutaran lewat Spotify.

## Fitur

- **Hari ini** (`/`): satu album kurasi Rolling Stone 500 per hari (dipilih dari tanggal lokal, sama sepanjang hari), alasan singkat, Buka Spotify, Aku sudah dengar, Simpan.
- **Cari** (`/jelajah`): cari musisi, "Mulai dari album ini", dua musisi mirip, "Lihat semua album" (urut tanggal terbaru), dan "Dari dengaranmu" (maks 3 artis teratas Spotify jika login).
- **Detail album**: cover, daftar lagu, Buka Spotify, Simpan, Aku sudah dengar.
- **Catatan**: Suka / Biasa / Tidak + satu kalimat (maks 140 karakter), boleh dilewati.
- **Koleksi** (`/koleksi`): tab Antrean dan Rak, ubah catatan, hapus dengan konfirmasi, kartu bagikan 1080x1920 (Simpan gambar / Web Share), ekspor/impor JSON.
- Offline: rak dan catatan tetap terbuka; halaman offline ramah saat navigasi gagal.

## Menjalankan lokal

Butuh Node.js dan `npm` (di Windows pakai `npm.cmd`).

```bash
npm.cmd install
npm.cmd run dev
```

Buka `http://127.0.0.1:5173`.

Perintah lain:

- `npm.cmd run build` — cek TypeScript + build production
- `npm.cmd run lint` — ESLint
- `npm.cmd run preview` — sajikan hasil build

Proxy Deezer untuk pengembangan lokal ada di `vite.config.ts` (memakai `netlify/functions/deezer.ts`); di Vercel dipakai `api/deezer.ts`. Jangan hapus keduanya.

## Login Spotify (opsional)

- Isi `VITE_SPOTIFY_CLIENT_ID` di `.env` (jangan pernah commit `.env`).
- Daftarkan redirect URI di Spotify Developer Dashboard: `http://127.0.0.1:5173/callback` untuk lokal, dan `https://<domain-anda>/callback` untuk production.
- Login memakai Authorization Code + PKCE (`user-top-read`), tanpa Client Secret. Token disimpan di `localStorage` dan di-refresh otomatis.
- Tanpa login semua fitur utama tetap jalan, kecuali "Dari dengaranmu".

## Data & cadangan

Semua data pengguna ada di browser (`localStorage`):

- `side-two:v2` — data utama: `{ version: 2, entries: { [id]: { album, status: 'queued' | 'heard', rating?, note?, addedAt, heardAt? } } }`.
- `side-two:v1` dan `side-two:saved-items` — kunci lama; dimigrasikan otomatis ke `side-two:v2` saat aplikasi dibuka, idempoten, dan tidak pernah dihapus. ID tanpa detail album tetap di kunci lama.
- `side-two:today-cache` — salinan album Hari ini untuk tampilan saat offline.
- `side-two:token` — token Spotify (jika login).

**Ekspor:** buka Koleksi → bagian Cadangan → **Ekspor JSON**. File `side-two-cadangan-YYYY-MM-DD.json` berisi seluruh entri Antrean dan Rak beserta catatan.

**Impor:** Koleksi → **Impor JSON** → pilih file cadangan. File divalidasi (`version: 2`, setiap entri lengkap); file tidak valid ditolak dengan pesan. Impor **menggabungkan** tanpa menimpa: entri yang sudah ada dipertahankan, entri baru ditambahkan.

**Pindah HP / reset:** ekspor dulu, lalu impor di perangkat baru. Menghapus data situs di browser akan menghapus `localStorage`; tanpa cadangan JSON, data tidak bisa dipulihkan.

## Teknologi

- Vite, React 19, TypeScript, CSS murni.
- Font Nunito di-host lokal di `public/fonts/`.
- PWA: `public/manifest.webmanifest`, service worker `public/sw.js` (cache `side-two-v25`), halaman offline `public/offline.html`.
- Deploy Vercel; push ke `main` otomatis deploy.

## Catatan tes

Lihat `AGENTS.md` dan `RENCANA.md` untuk catatan per fase. Tes di HP asli (install PWA, login Spotify asli, Web Share) hanya bisa dilakukan pemilik.
