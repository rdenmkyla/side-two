# Side Two — DESIGN.md

> Pedoman visual. Arah: profesional-minimalis dengan latar krem hangat, navy, dan aksen emas dari logo.

## 1. Arah
- **Pastel + kartu rounded**: latar gradient pastel per layar, kartu putih lembut, tombol pill hitam, tombol bulat putih, navbar mengambang.
- Mobile-first Android; grid rapi; tipografi sans tebal (Plus Jakarta Sans 800 untuk judul).
- Satu layar = beberapa bagian jelas; pengguna memilih, bukan ditodong.
- Tanpa gradient neon, glassmorphism berlebihan, animasi pajangan, atau emoji di UI.

## 2. Latar
Semua layar memakai satu latar krem hangat `#f7f5f0` (sama dengan latar logo) tanpa gradient pastel. Aksen warna diambil dari logo: navy `#14233b`, biru `#27446b`, emas `#e3b866`.

## 3. Signature
- **Logo**: piringan vinyl navy dengan wajah emas yang mengedip dan tersenyum (file `public/logo.svg`) + wordmark "Side Two" 800; ikon PWA memakai logo yang sama di latar krem.
- **Kartu album**: cover persegi 1:1 radius 12–14px, kartu putih radius 18px dengan border tipis, shadow halus.
- **Best Album of All Time**: kartu putih di tengah dengan cover yang membesar mengikuti tinggi layar (hingga penuh lebar kartu, tanpa ruang kosong kiri-kanan di dalam kartu), baris atas "Rolling Stone 500" + tanggal, judul 800 satu baris, dan aksi pill hitam. Tombol ganti album berlabel "Selanjutnya".
- **Aksi**: tombol navy "Buka Spotify"; lalu tombol berlabel dengan ikon (Simpan; di Beranda: Selanjutnya) agar fitur langsung terbaca.
- **Navbar**: bar putih di bawah (mobile) berisi Beranda / Rekomendasi / Jelajah / Koleksi; item aktif memakai latar navy lembut dan teks navy. Tiap ketukan navbar langsung membuka halaman utama tab tersebut (subhalaman seperti pencarian/detail musisi/detail album di-reset), dengan `interactive-widget=resizes-content` agar navbar tetap di atas keyboard.
- **Best Album actions**: pill hitam "Buka Spotify" + tombol berlabel "Simpan" dan "Selanjutnya" (dengan ikon). Cover hanya di-tap untuk membuka detail album; tidak ada gestur geser di Beranda (cukup tombol).
- **Detail album**: overlay bottom sheet ala player — cover besar, judul, artis, baris tanggal rilis · durasi · jumlah lagu, tombol Buka Spotify / Simpan / Sudah Didengar, lalu daftar lagu dengan durasi. Tanpa kontrol pemutaran palsu.
- **Dengaran page**: daftar kartu satu kolom; cover 104px kiri, detail kanan (label sumber, judul, nama artis rapat), baris aksi di bawah.

## 4. Font
- Satu keluarga utama: `Plus Jakarta Sans` (400–800), di-host lokal di `public/fonts/`.
- Judul halaman: 800, 34px, tracking -0.045em.
- Judul bagian: 800, 24px, tracking -0.035em.
- Judul album: 800, 16–27px; artis 500 muted; meta 10–11px uppercase tracking 0.1em.

## 5. Palet
| Peran | Nilai |
| --- | --- |
| Latar dasar | `#f5f2ec` |
| Permukaan | `#ffffff` / `rgba(255,255,255,0.92–0.94)` |
| Teks utama / pill hitam | `#111115` |
| Teks sekunder | `rgba(17,17,21,0.62–0.78)` |
| Danger | `#b42318` |
| Shadow kartu | `0 22px 44px -26px rgba(60,22,45,0.45), 0 4px 10px rgba(60,22,45,0.05)` |

## 6. Layout
- Kolom max-width 440px di tengah; padding 14–20px; padding bawah 96px untuk navbar.
- Grid album 2 kolom di mobile, 3 kolom di ≥560px.
- Kartu Best Album of All Time: vertikal di mobile, horizontal (cover 220px) di ≥560px.
- Jelajah: halaman awal hanya judul + tombol pencarian (tanpa shelf rekomendasi musisi); halaman cari punya kotak pencarian yang naik dengan animasi saat dibuka, langsung memfokuskan input (keyboard terbuka), tombol kembali sejajar tinggi dengan kotak cari, dan histori pencarian campuran musisi + album/EP.
- Rekomendasi: daftar kartu satu kolom panjang (hingga 5 kelompok, masing-masing sampai 6 kartu, bisa di-scroll) dengan label "Karena kamu mendengarkan {artis}."; refresh lewat tarik ke bawah (pull-to-refresh) atau tombol refresh bulat melayang di kanan bawah di atas navbar.
- Jelajah: album & EP musisi ditampilkan berurutan berdasarkan tanggal rilis terbaru.

## 7. Komponen
- **Tombol utama**: navy `#14233b`, teks putih, radius 12px, tinggi 46px, shadow halus; hover `#1c3352`.
- **Pill putih / tombol bulat**: `rgba(255,255,255,0.9)`, shadow lembut, ikon garis 2px.
- **Navbar**: fixed bottom, width `min(92vw, 420px)`, pill putih, item aktif hitam; di ≥560px label tampil.
- **Search field**: pill putih tinggi 50px yang fleksibel mengikuti lebar layar (tidak meluber ke kanan), tombol back kotak 50px sejajar tinggi dengan field, ikon kaca pembesar, fokus ring hitam.
- **Fokus keyboard**: outline 2px `#111115` offset 3px.
- **Transisi**: masuk halaman/card 280–340ms, swipe card 200ms, hover/tombol 120–180ms, fade-in cover 320ms, pop ikon aktif 220ms; hormati `prefers-reduced-motion`.
- **Micro-feedback**: toast singkat untuk simpan/didengar/refresh, haptic halus (jika didukung), judul tab per halaman, tombol hapus pencarian.

## 8. Konten & Nada
- Profesional, ringkas, faktual. Hindari "cocok untukmu".
- Label sumber: "Karena kamu mendengarkan {artis}." / "Berdekatan dengan {artis}." / "Rolling Stone 500".
- Nama: "Side Two". Tagline: "Your taste, one layer deeper."
- Atribusi wajib: "Data dari Spotify dan Deezer."

## 9. PWA
- `theme_color` `#f5f2ec`; ikon vinyl "SIDE TWO"; service worker `side-two-v24`; halaman offline `public/offline.html`.
- Font Plus Jakarta Sans di-host lokal.

## 10. Larangan
- Tanpa gradient neon, glassmorphism berlebihan, blob/particle, animasi auto-play.
- Tanpa emoji di UI; tanpa badge/statistik palsu.
