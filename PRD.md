# Side Two — PRD

> Your taste, one layer deeper.

## 1. Ringkasan
Side Two adalah lapisan penemuan **album dan EP**. Pengguna datang karena ingin mendengarkan album/EP, lalu Side Two membantu menemukan pilihan dan mengarahkan ke Spotify untuk memutar. Side Two tidak memutar musik dan tidak menilai selera pengguna.

## 2. Prinsip
- App menyodorkan pilihan; pengguna yang memilih.
- Jangan sok tahu: sebut sumber rekomendasi secara faktual, bukan klaim "cocok untuk kamu".
- App tidak memutar lagu. Semua pemutaran terjadi di Spotify.
- Tanpa login tetap berguna: Album of the Day dan Jelajah tersedia.
- Bahasa antarmuka profesional, ringkas, dan konsisten.

## 3. Struktur Halaman
Navbar utama: **Beranda**, **Rekomendasi**, **Jelajah**, **Koleksi**. Di mobile memakai bottom navigation; di layar lebar menjadi navigasi atas.

### 3.1 Beranda
Urutan bagian:
1. **Best Album of All Time** (Album of the Day) — satu album dari daftar Rolling Stone 500 Greatest Albums of All Time (edisi 2023, peringkat 1–50), dipilih acak setiap kali app dibuka; tombol Next memilih album berikutnya. Daftar kurasi disimpan di repo (`src/data/curated.ts`) dan dicocokkan ke Spotify.
2. **Dari dengaranmu** (hanya jika login Spotify) — beberapa album/EP dari artis yang mirip dengan artis yang pengguna putar. Label sumber: "Karena kamu memutar {artis}." atau format netral setara. Jika belum login, tampilkan ajakan login kecil, bukan bagian penuh.
3. **Jelajah** — pencarian musisi; setelah memilih musisi tampil album/EP musisi tersebut dan album/EP dari musisi lain yang berdekatan.

### 3.2 Rekomendasi (`/rekomendasi`, alias `/dengaran`)
- Halaman khusus berisi daftar panjang album/EP dari artis yang berdekatan dengan musisi yang diputar pengguna di Spotify, bisa di-scroll sampai bawah; refresh dengan tarik ke bawah.
- Tiap kartu menampilkan label sumber "Karena kamu mendengarkan {artis}."
- Kartu disusun satu kolom dengan cover di kiri, detail di kanan, dan baris aksi sejajar di bawah (Buka Spotify, Simpan, Sudah Didengar, Ganti).
- Tarik ke bawah (pull-to-refresh) mengacak ulang pilihan; refresh browser juga menghasilkan rekomendasi baru.
- Jika belum login, tampilkan ajakan masuk.
- Kartu bisa diklik untuk membuka layar detail album.

### 3.3 Jelajah
- Input pencarian musisi.
- Hasil pencarian berupa daftar musisi.
- Halaman/detail musisi: daftar semua album dan EP musisi diurutkan berdasarkan tanggal rilis (terbaru dulu), plus musisi berdekatan beserta album/EP-nya.
- Tombol kembali ke hasil pencarian.

### 3.4 Detail Album (overlay ala player)
- Dibuka dengan menekan cover/kartu album di Beranda, Rekomendasi, atau Jelajah.
- Menampilkan cover besar, judul album, artis, tanggal rilis, durasi total, jumlah lagu, daftar lagu + durasi tiap lagu, serta tombol Buka Spotify, Simpan, dan Sudah Didengar.
- Tidak ada pemutar musik; semua pemutaran lewat Spotify.

### 3.5 Koleksi
- Menampilkan album/EP yang disimpan.
- Aksi buka di Spotify dan hapus.
- Kondisi belum login diarahkan untuk masuk.

## 4. Aksi Tiap Album/EP
Setiap kartu album/EP memiliki:
- **Buka Spotify** — membuka tautan album di Spotify; menandai Sudah Didengar.
- **Simpan** — menyimpan/menghapus dari Koleksi.
- **Sudah Didengar** — menandai album agar tidak muncul lagi di rekomendasi.
- **Ganti** — mengganti album pada kartu tersebut dengan kandidat lain dari sumber yang sama:
  - Album of the Day: kandidat kurasi berikutnya.
  - Dari dengaranmu: kandidat lain dari artis/sumber yang sama.
  - Jelajah: kandidat lain dari musisi atau musisi berdekatan yang sama.

## 5. Sumber Data
- **Spotify**: login PKCE (`user-top-read`), membaca top artists/tracks, dan tautan album. Tidak memakai endpoint `recommendations`, `related-artists`, `audio-features`, atau field `genres`.
- **Deezer** lewat proxy serverless (`api/deezer.ts` / `netlify/functions/deezer.ts`): pencarian musisi, album/EP musisi, musisi berdekatan, dan metadata album/EP. Last.fm tidak digunakan.
- **Kurasi**: daftar Album of the Day statis di repo, diisi dari histori/kurasi pemilik lalu dicocokkan ke Spotify saat build/runtime.
- Tanpa login: tautan Spotify untuk hasil Jelajah memakai halaman pencarian Spotify bila ID album belum diketahui; jika login, gunakan tautan album langsung.

## 6. Logika Rekomendasi
1. **Best Album of All Time** (Album of the Day): pilih indeks berdasarkan tanggal lokal; rotasi harian; semua pengguna mendapat album yang sama.
2. **Dari dengaranmu**: ambil top artists (dan top tracks bila diperlukan) Spotify; cari artis terkait dan album/EP di Deezer; cocokkan ke Spotify; buang album/EP yang sudah didengar, tidak disukai, atau duplikat; tampilkan beberapa kartu dengan label sumber.
3. **Jelajah**: `search/artist` Deezer -> pilih musisi -> `artist/{id}/albums` (album + EP) dan `artist/{id}/related` -> album/EP musisi berdekatan -> cocokkan ke Spotify.
4. Filter hanya album dan EP; buang single, live, kompilasi, soundtrack.

## 7. Penyimpanan
- `localStorage` kunci `side-two:v1`: `{ heard, saved, disliked, liked }` berisi ID album Spotify.
- Rekomendasi aktif dan riwayat tampilan boleh disimpan di `side-two:active` agar reload tidak mengulang album.
- Token Spotify disimpan di `localStorage` dan di-refresh otomatis.

## 8. Desain
- Mobile-first Android, light mode, minimalis, tipografi klasik/profesional, grid rapi.
- Tanpa gradient neon, glassmorphism, animasi pajangan, atau auto-play.
- Detail visual ada di `DESIGN.md`.

## 9. Teknis
- Vite + React + TypeScript; deploy Vercel.
- PWA: manifest, service worker, ikon, halaman offline.
- Proxy Deezer perlu ditambah aksi pencarian musisi dan dukungan EP.
- Perintah: `npm.cmd run dev`, `npm.cmd run build`, `npm.cmd run lint`.

## 10. Strategi Tes
- Build + lint lolos.
- Tanpa login: Album of the Day dan Jelajah berjalan; bagian Dari dengaranmu menampilkan ajakan login.
- Login: Dari dengaranmu menampilkan beberapa album/EP dengan label sumber.
- Aksi Buka Spotify, Simpan, Sudah Didengar, Ganti bekerja; album yang sudah didengar tidak muncul lagi.
- Ganti pada tiap kartu mengganti album dari sumber yang sama.
- PWA: install, buka offline menampilkan halaman offline.

## 11. Tahap Berikutnya
- [x] Feed Beranda (Best Album of All Time + tautan Histori; tanpa card Jelajah).
- [x] Halaman Jelajah + pencarian musisi + musisi berdekatan.
- [x] Dukungan EP di proxy Deezer.
- [x] Navbar Beranda / Jelajah / Koleksi.
- [x] Copywriting profesional dan desain pastel Sonora di `DESIGN.md`.
