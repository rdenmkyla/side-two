# Side Two — DESIGN.md

> Pedoman visual. Tema terang, minimalis, tanpa AI slop.

## 1. Arah
- **Album sleeve editorial**: terasa seperti cover belakang vinyl — tipografi rapi, metadata kecil, banyak ruang kosong.
- Mobile-first, satu album = satu layar, satu keputusan utama.
- Tenang dan formal; produk tidak boleh terasa seperti landing page marketing.

## 2. Referensi
- (Diisi setelah pemilik proyek mengumpulkan referensi.)
- Prinsip yang diambil: whitespace luas, hierarki tipografi kuat, aksen warna sangat hemat.

## 3. Signature
- Cover album sebagai elemen terbesar dan satu-satunya gambar besar.
- Metadata (tahun, genre) ditulis kecil, uppercase, monospace — seperti label katalog.
- Judul album memakai bold geometric sans Plus Jakarta Sans, bukan serif — terasa modern dan mirip Spotify.

## 4. Font
- UI/body: `Plus Jakarta Sans, sans-serif` (fallback system sans).
- Judul album: `Plus Jakarta Sans`, bold 700.
- Metadata kecil: `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` (uppercase, letter-spacing 0.06em).
- Skala: 12px (metadata), 14px (body/artis), 20px (judul album mobile), 24px (judul album ≥421px), 28px (brand).

## 5. Palet
| Peran | Hex |
| --- | --- |
| Background | `#FAF9F6` (off-white hangat, bukan putih murni) |
| Surface | `#FFFFFF` |
| Text primary | `#141414` |
| Text secondary | `#6B6B6B` |
| Border | `#E4E1DA` |
| Accent / aksi utama | `#1B5E3B` (hijau tua tenang) |
| Accent hover | `#164D30` |
| Danger / tidak suka | `#A33A2B` |

- Maksimal satu warna aksen per layar. Warna lain hanya netral.

## 6. Layout & Spacing
- Container mobile: padding 20px, max-width 420px, center.
- Tablet/desktop (`min-width: 421px`): padding 32px, max-width 480px.
- Grid 4 kolom (mobile), gutter 16px.
- Skala spasi kelipatan 4px: 4, 8, 12, 16, 20, 24, 32, 48, 64.
- Satu layar: brand kecil di atas, cover, judul, artis, alasan, metadata, aksi, preview "Dengarkan lagi". Tidak ada sidebar, tab panjang, atau feed.

## 7. Komponen
- **Tombol primer**: solid `#1B5E3B`, teks putih, radius 6px, tinggi 44px, font-weight 600, tanpa shadow.
- **Tombol sekunder**: transparan, border 1px `#E4E1DA`, teks `#141414`, radius 6px.
- **Tombol teks/tersier**: tanpa border, underline saat hover.
- **Kartu album**: tanpa shadow, radius 8px, border 1px `#E4E1DA`, background `#FFFFFF`, padding 20px.
- **Cover**: rasio 1:1, radius 4px, lebar penuh kartu.
- **Alasan rekomendasi**: teks 13px `#6B6B6B`, di antara artis dan metadata.
- **Tag mode**: pill kecil border 1px, monospace 12px (mis. `SESUAI SELERA`, `EKSPLORASI`).
- **Chip aksi**: border 1px `#E4E1DA`, radius 6px, uppercase monospace 12px; hover background `#164D30` teks putih; aktif background `#1B5E3B` teks putih.
- **Navigasi Koleksi**: tombol teks persisten di header + kbd `L`.
- **Fokus keyboard**: outline 2px `#1B5E3B` offset 2px.
- **Transisi**: hanya opacity/color 150ms ease; hormati `prefers-reduced-motion`.

## 8. Konten
- Nama: "Side Two". Tagline: "Your taste, one layer deeper."
- Atribusi wajib di footer: "Data dari Spotify dan Deezer".
- Nada teks: formal, singkat, tanpa seruan berlebihan.
- Contoh alasan: "Direkomendasikan karena Anda mendengarkan The Adams."
- Kondisi kosong: ajakan singkat memilih genre atau seed.

## 9. Larangan (Anti-Slop)
- Tanpa gradient (terutama ungu/biru neon), glassmorphism, blur backdrop, atau glow.
- Tanpa blob/particle/animasi auto-play; tanpa emoji di UI.
- Tanpa icon library berlebihan; ikon hanya kalau perlu, dengan aria-label.
- Tanpa shadow berat atau kartu bertumpuk; kedalaman cukup lewat border.
- Tanpa banyak badge, progress bar, statistik palsu, atau copy marketing.
- Tanpa dark mode toggle di Tahap 1.
- Tanpa radius besar seragam (16–24px) di semua elemen.
- Tanpa font dekoratif berlebihan atau lebih dari 2 keluarga font utama.

## 10. PWA
- Ikon: lingkaran vinyl hijau `#1B5E3B` di atas krem `#FAF9F6`, tersedia 192, 512, maskable 512, dan apple-touch-icon 180.
- `theme_color` dan `background_color` manifest: `#FAF9F6`; mode `standalone`.
