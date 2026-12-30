# Side Two — DESIGN.md

> Pedoman visual. Arah: pastel modern ala audio player (referensi Sonora), diadaptasi untuk penemuan album/EP.

## 1. Arah
- **Pastel + kartu rounded**: latar gradient pastel per layar, kartu putih lembut, tombol pill hitam, tombol bulat putih, navbar mengambang.
- Mobile-first Android; grid rapi; tipografi sans tebal (Plus Jakarta Sans 800 untuk judul).
- Satu layar = beberapa bagian jelas; pengguna memilih, bukan ditodong.
- Tanpa gradient neon, glassmorphism berlebihan, animasi pajangan, atau emoji di UI.

## 2. Latar per layar
| Layar | Gradasi |
| --- | --- |
| Beranda | Periwinkle: `radial-gradient(125% 95% at 10% 0%, #f0f3fe 0%, #d6e0fa 46%, #bccbf3 100%)` |
| Rekomendasi | Pink: `radial-gradient(125% 100% at 10% 0%, #feeaf2 0%, #f7cbdc 48%, #eeadc8 100%)` |
| Jelajah | Lavender: `radial-gradient(125% 95% at 10% 0%, #f0eafd 0%, #ddd3f8 48%, #ccc0f1 100%)` |
| Koleksi | Mint: `radial-gradient(125% 95% at 10% 0%, #eef6f0 0%, #d6e9dc 48%, #c2dfcb 100%)` |

Dipasang lewat `.app-shell::before` (fixed, full viewport) dengan `data-page` pada wrapper aplikasi.

## 3. Signature
- **Logo**: piringan vinyl hitam dengan label pink berisi angka "2" + wordmark "Side Two" 800; ikon PWA memakai mark yang sama di latar krem.
- **Kartu album**: cover persegi 1:1 radius 20px, kartu putih translusen radius 24px, shadow lembut.
- **Best Album of All Time**: kartu besar putih dengan cover penuh, label "Rolling Stone 500", judul 800, dan aksi pill hitam.
- **Aksi**: pill hitam "Buka Spotify"; pill putih "Simpan"; tombol bulat putih untuk Sudah Didengar dan Ganti.
- **Navbar**: pill putih mengambang di bawah (mobile) berisi Beranda / Rekomendasi / Jelajah / Koleksi; item aktif pill hitam.
- **Best Album actions**: pill hitam "Buka Spotify" + tombol bulat putih Simpan & Sudah Didengar, lalu tombol teks "Next" lebar penuh di bawahnya. Cover bisa digeser ala Swipefy: kanan = Simpan, kiri = Lewati/Sudah Didengar; tap cover membuka detail album.
- **Detail album**: overlay bottom sheet ala player — cover besar, judul, artis, baris tanggal rilis · durasi · jumlah lagu, tombol Buka Spotify / Simpan / Sudah Didengar, lalu daftar lagu dengan durasi. Tanpa kontrol pemutaran palsu.
- **Dengaran page**: daftar kartu satu kolom; cover 104px kiri, detail kanan, baris aksi sejajar di bawah.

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
- Jelajah: kartu album utama + daftar musisi berdekatan dengan layout cover kiri, detail kanan.
- Rekomendasi: daftar kartu satu kolom panjang (bisa di-scroll); refresh dengan tarik ke bawah (pull-to-refresh), tanpa tombol muat ulang.
- Jelajah: album & EP musisi ditampilkan berurutan berdasarkan tanggal rilis terbaru.

## 7. Komponen
- **Pill hitam**: `#111115`, teks putih, radius 999px, tinggi 46px, shadow; hover `#24242c`.
- **Pill putih / tombol bulat**: `rgba(255,255,255,0.9)`, shadow lembut, ikon garis 2px.
- **Navbar**: fixed bottom, width `min(92vw, 420px)`, pill putih, item aktif hitam; di ≥560px label tampil.
- **Search field**: pill putih tinggi 52px, ikon kaca pembesar, fokus ring hitam.
- **Fokus keyboard**: outline 2px `#111115` offset 3px.
- **Transisi**: masuk halaman/card 280–340ms, swipe card 200ms, hover/tombol 120–180ms, fade-in cover 320ms, pop ikon aktif 220ms; hormati `prefers-reduced-motion`.
- **Micro-feedback**: toast singkat untuk simpan/didengar/refresh, haptic halus (jika didukung), judul tab per halaman, tombol hapus pencarian.

## 8. Konten & Nada
- Profesional, ringkas, faktual. Hindari "cocok untukmu".
- Label sumber: "Karena kamu mendengarkan {artis}." / "Berdekatan dengan {artis}." / "Rolling Stone 500".
- Nama: "Side Two". Tagline: "Your taste, one layer deeper."
- Atribusi wajib: "Data dari Spotify dan Deezer."

## 9. PWA
- `theme_color` `#f6f3ec`; ikon vinyl "SIDE TWO"; service worker `side-two-v6`; halaman offline `public/offline.html`.
- Font Plus Jakarta Sans di-host lokal.

## 10. Larangan
- Tanpa gradient neon, glassmorphism berlebihan, blob/particle, animasi auto-play.
- Tanpa emoji di UI; tanpa badge/statistik palsu.
