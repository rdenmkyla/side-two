# Side Two — DESIGN.md

> Pedoman visual. Arah: rak penemuan album/EP yang tenang, profesional, dan mobile-first.

## 1. Arah
- **Editorial klasik**: latar kertas hangat, tipografi serif untuk judul, sans untuk UI, garis tipis, dan ruang bernapas.
- Mobile-first untuk Android; grid rapi dan konsisten di semua layar.
- Satu halaman berisi beberapa bagian yang jelas; pengguna memilih, bukan ditodong.
- Tanpa gradient neon, glassmorphism, animasi pajangan, atau emoji di UI.

## 2. Palet
| Peran | Nilai |
| --- | --- |
| Latar | `#f6f3ec` |
| Permukaan / kartu | `#ffffff` |
| Teks utama | `#171716` |
| Teks sekunder | `rgba(23, 23, 22, 0.68)` |
| Garis | `rgba(23, 23, 22, 0.14)` |
| Aksen | `#1f4d3a` |
| Aksen hover | `#173a2c` |
| Danger | `#a33a2b` |

## 3. Tipografi
- Judul dan nama album: `Newsreader` (serif klasik), weight 600–700, tracking rapat.
- UI, label, tombol: `Plus Jakarta Sans`, weight 500–700.
- Judul bagian: 22–26px serif; judul halaman: 34–38px serif.
- Judul album di kartu: 16–18px serif; meta: 11–12px uppercase sans, tracking 0.08em.
- Body: 14–15px, line-height 1.55.

## 4. Layout
- Kolom maksimal 720px di tengah; padding samping 16px (24px di ≥720px).
- Navbar bawah fixed di mobile (tinggi 60px + safe-area), berisi Beranda / Jelajah / Koleksi dengan ikon garis 2px dan label.
- Di ≥720px navbar menjadi bar atas; konten tidak tertutup.
- Grid album: 2 kolom di mobile, 3–4 kolom di layar lebar; jarak 12–16px; kartu album cover 1:1.
- Bagian beranda dipisah garis tipis dan judul bagian; urutan: Album of the Day, Dari dengaranmu, Jelajah.

## 5. Komponen
- **Album card**: cover 1:1 radius 8px, judul serif, artis sans muted, meta tahun · jenis, label sumber jika ada, lalu aksi ringkas: Buka Spotify, Simpan, Sudah Didengar, Ganti.
- **Tombol utama**: pill/solid aksen `#1f4d3a`, teks putih, tinggi minimal 44px; tombol sekunder outline tipis; tombol ikon bulat 44px.
- **Album of the Day**: kartu lebar penuh dengan cover besar, label tanggal/kurasi, alasan singkat netral, dan aksi lengkap.
- **Bagian Dari dengaranmu**: daftar kartu album dengan label "Karena kamu memutar {artis}."; jika belum login, kartu ajakan kecil dengan tombol Masuk.
- **Jelajah**: input pencarian dengan ikon, daftar hasil musisi, detail musisi berisi album/EP dan musisi berdekatan.
- **Navbar**: latar permukaan, garis atas tipis, item aktif memakai aksen dan indikator garis.
- **Fokus keyboard**: outline 2px aksen offset 2px.
- **Transisi**: hanya opacity/transform ringan 120–180ms; hormati `prefers-reduced-motion`.

## 6. Konten & Nada
- Profesional, ringkas, faktual. Hindari "cocok untukmu", "kamu pasti suka".
- Label sumber: "Karena kamu memutar {artis}." / "Musisi yang berdekatan dengan {artis}." / "Album of the Day".
- Nama: "Side Two". Tagline: "Your taste, one layer deeper."
- Atribusi wajib: "Data dari Spotify dan Deezer."
- Login: "Masuk dengan Spotify" dengan penjelasan singkat bahwa Side Two hanya membaca artis teratas.

## 7. PWA
- `theme_color` `#f6f3ec`; ikon vinyl "SIDE TWO"; service worker `side-two-v5`; halaman offline `public/offline.html`.
- Font di-self-host di `public/fonts/`.

## 8. Larangan
- Tanpa gradient neon, glassmorphism, blob/particle, animasi auto-play.
- Tanpa emoji di UI.
- Tanpa badge/statistik palsu.
- Maksimal dua keluarga font (serif judul + sans UI).
