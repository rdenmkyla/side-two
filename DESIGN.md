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
- Judul album memakai bold geometric sans Plus Jakarta Sans, bukan serif � terasa modern dan mirip Spotify\.

## 4. Font
- UI/body: system sans — `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`.
- Judul album: `Georgia, "Times New Roman", serif`.
- Metadata kecil: `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` (uppercase, letter-spacing 0.06em).
- Skala: 14px (caption), 16px (body), 20px (subjudul), 28–32px (judul album), 40px (headline).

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
- Grid 4 kolom (mobile), gutter 16px.
- Skala spasi kelipatan 4px: 4, 8, 12, 16, 20, 24, 32, 48, 64.
- Satu layar: brand kecil di atas, cover, metadata, judul, artis, alasan, aksi. Tidak ada sidebar, tab panjang, atau feed.

## 7. Komponen
- **Tombol primer**: solid `#1B5E3B`, teks putih, radius 6px, tinggi 44px, font-weight 600, tanpa shadow.
- **Tombol sekunder**: transparan, border 1px `#141414`, teks `#141414`, radius 6px, tinggi 44px.
- **Tombol teks/tersier**: tanpa border, underline saat hover.
- **Kartu album**: tanpa shadow, radius 8px, border 1px `#E4E1DA`, background `#FFFFFF`, padding 20px.
- **Cover**: rasio 1:1, radius 4px, lebar penuh kartu.
- **Alasan rekomendasi**: teks 14px `#6B6B6B`, italic ringan opsional, di bawah judul.
- **Tag mode**: pill kecil border 1px, monospace 12px (mis. `SESUAI SELERA`, `EKSPLORASI`).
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
