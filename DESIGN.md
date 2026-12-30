# Side Two — DESIGN.md

> Pedoman visual. Arah: pastel modern ala audio player (referensi Dribbble "Sonora" oleh Sadekur Rahman), diadaptasi ke Side Two.

## 1. Arah
- **Pastel + editorial**: tiap layar punya latar pastel lembut (biru periwinkle → pink → lavender), sementara cover album menjadi fokus utama dalam frame kotak. Vinyl hanya menjadi aksen identitas pada logo.
- Mobile-first, satu album = satu layar, satu keputusan utama; ruang kosong dipakai untuk memberi napas pada cover dan teks.
- Variasi visual datang dari cover album serta aksen warna kecil. Hindari menambah ornamen atau badge yang tidak membantu pengguna.
- Hierarki aksi jelas: "Buka di Spotify" utama; "Ganti album" sekunder; simpan, koleksi, dan ubah selera mudah ditemukan namun tidak mendominasi.
- Referensi: <https://dribbble.com/shots/28017869-Audio-Player-Mobile-App-Design>.

## 2. Latar per layar
| Layar | Gradasi |
| --- | --- |
| Login / callback | Periwinkle: `radial-gradient(125% 95% at 10% 0%, #f0f3fe 0%, #d6e0fa 46%, #bccbf3 100%)` |
| Album (utama) | Pink: `radial-gradient(125% 100% at 10% 0%, #feeaf2 0%, #f7cbdc 48%, #eeadc8 100%)` |
| Koleksi | Lavender: `radial-gradient(125% 95% at 10% 0%, #f0eafd 0%, #ddd3f8 48%, #ccc0f1 100%)` |

Gradasi dipasang lewat `.shell::before` (fixed, full viewport) supaya di desktop tetap penuh layar di belakang kolom 440px.

## 3. Signature
- **Frame album** sebagai hero: cover persegi 1:1, radius 18–22px, object-fit cover, shadow lembut; tanpa vinyl di area rekomendasi.
- **Logo**: ikon piringan hitam kecil (32px) dengan teks "SIDE TWO" melengkung di ring luar + wordmark "Side Two" 800. Ikon PWA memakai piringan yang sama di atas latar gradasi pink→ungu.
- **Alasan rekomendasi** tampil di kartu putih floating (rounded 22px, shadow lembut), teks tengah tebal — seperti kartu lirik di referensi.
- **Aksi**: dock pill putih berisi tombol "Ganti" (ikon refresh) + pill hitam "Buka di Spotify ↗"; "Ubah selera" jadi tautan teks kecil di bawah.
- **Simpan & Koleksi**: dua tombol bulat putih 44px di topbar (bookmark = simpan album ini, ikon stack = halaman Koleksi).

## 4. Font
- Satu keluarga: `Plus Jakarta Sans` (400, 500, 600, 700, 800).
- Judul login: 800, `clamp(38px, 11vw, 48px)`, line-height 1.02, tracking `-0.045em`, max-width 12ch.
- Judul album: 800, 29px (31px ≥480px), tracking `-0.035em`, line-height 1.08.
- Nama artis: 500, 16px, warna muted.
- Meta (tahun · genre): 700, 11px, uppercase, tracking `0.1em`, muted.
- Body/lead: 15px, line-height 1.55.

## 5. Palet
| Peran | Nilai |
| --- | --- |
| Text utama / pill hitam | `#111115` |
| Text sekunder | `rgba(17,17,21,0.6)` / `rgba(17,17,21,0.78)` |
| Putih / kartu | `#ffffff` (kartu pakai `rgba(255,255,255,0.92–0.94)`) |
| Aksen pink | `#f25c9f` |
| Aksen ungu (busur vinyl) | `#8b5cf6` |
| Danger | `#b42318` |
| Shadow kartu | `0 26px 50px -30px rgba(60,22,45,0.55), 0 4px 10px rgba(60,22,45,0.06)` |
| Shadow tombol bulat | `0 10px 22px -12px rgba(40,18,40,0.45), 0 2px 4px rgba(40,18,40,0.06)` |

## 6. Layout & Spacing
- Kolom: max-width 440px, center; padding shell 14px 22px 16px (22px 26px di ≥480px).
- Topbar: min-height 48px, brand di kiri, tombol bulat/tautan di kanan.
- Urutan layar album: topbar → frame cover kotak (lebar `min(78vw, 320px)`, center) → judul → artis → meta → kartu alasan → dock aksi → "Ubah selera" → footer atribusi.
- Pada layar pendek, skala vinyl turun secara responsif agar judul dan aksi utama tidak terdorong jauh ke bawah. Semua target sentuh minimal 44px.
- Footer: garis atas tipis `rgba(17,17,21,0.1)`, teks 11.5px muted, wajib "Data dari Spotify dan Deezer." (di Koleksi ditambah tautan "Keluar dari Spotify").

## 7. Komponen
- **Album frame (`.album-frame`)**: persegi 1:1, lebar responsif maksimal 320px, radius 18–22px, crop `object-fit: cover`, bayangan lembut.
- **Pill hitam (`.btn-dark`, `.dock-primary`)**: background `#111115`, teks putih, radius 999px, tinggi 56px (dock 48px), font 700; shadow `0 18px 32px -18px rgba(17,17,21,0.7)`; hover `#24242c`; active `scale(0.98)`.
- **Pill putih (`.btn-soft`, `.dock`)**: background `rgba(255,255,255,0.9–0.94)`, teks `#111115`, radius 999px, shadow kartu.
- **Tombol bulat (`.round-btn`)**: 44px, lingkaran putih `rgba(255,255,255,0.92)`, ikon 17px garis 2px; state aktif (`aria-pressed="true"`) jadi hitam dengan ikon putih terisi.
- **Dock aksi**: pill putih padding 6px, isi `[↻ Ganti]` + `[Buka di Spotify ↗]` (flex 1, pill hitam 48px).
- **Kartu alasan (`.reason-card`)**: putih 94%, radius 22px, padding 16px 20px, teks 16px 700 center, shadow kartu.
- **Kartu koleksi**: putih 93%, radius 22px, cover 54px radius 14px, judul 15px 700, meta 12.5px muted, ikon buka + tombol hapus bulat.
- **Chip genre/artis**: pill tinggi 42px, padding 0 16px, font 600 14px; di latar pastel putih + shadow tipis; di dalam sheet `#f4f2f8` tanpa shadow; aktif hitam/putih.
- **Tab sheet**: track pill `rgba(17,17,21,0.06)`, tab aktif pill hitam putih (seperti segmented control di referensi).
- **Sheet "Ubah selera"**: bottom sheet putih radius 30px atas, handle 40×4px, backdrop `rgba(24,14,34,0.34)` + `backdrop-filter: blur(10px)`, animasi naik 260ms, tutup lewat backdrop / Esc / Batal.
- **Input**: tinggi 50px, radius 16px, background `#f4f2f8`, fokus border hitam + ring `rgba(17,17,21,0.08)`.
- **Skeleton loading**: piringan `rgba(255,255,255,0.5)` + 2 baris, animasi pulse 1.5s.
- **Fokus keyboard**: outline 2px `#111115` offset 3px.
- **Transisi**: perpindahan rekomendasi memakai fade + gerak vertikal kecil (180–240ms); sheet naik 260ms; kontrol memakai transform/color/opacity/background 100–200ms. Tidak ada animasi autoplay atau vinyl berputar terus-menerus. Hormati `prefers-reduced-motion`.
- **Spacing**: konten utama di tengah vertikal (`.main > * { margin-block: auto }`); jarak lead→tombol login 22px; pada layar ≤700px tinggi vinyl/frame dan font judul login mengecil agar muat satu layar tanpa scroll; padding shell mengikuti `env(safe-area-inset-*)`.

## 8. Konten
- Nama: "Side Two". Tagline: "Your taste, one layer deeper."
- Nada teks: ringkas, hangat, tidak berlebihan. Alasan: "Karena Anda mendengarkan {artis}." / "Karena Anda memilih genre {Genre}."
- Atribusi wajib di footer: "Data dari Spotify dan Deezer".
- Kondisi kosong: ajakan singkat memilih genre atau seed.
- Login: judul "Satu album baru, sesuai selera Anda.", lead singkat, satu pill hitam "Masuk dengan Spotify".

## 9. Larangan (Anti-Slop)
- Tanpa glassmorphism berlebihan (blur hanya di backdrop sheet), tanpa glow neon, tanpa blob/particle/animasi auto-play, tanpa emoji di UI.
- Tanpa ikon library berat; ikon garis 2px inline saja.
- Tanpa banyak badge, progress bar, statistik palsu, atau copy marketing.
- Tanpa dark mode toggle.
- Tanpa radius kecil-kaku di semua elemen; pill dan kartu besar dipakai konsisten dengan referensi.
- Maksimal satu keluarga font.

## 10. PWA
- Ikon: tetap ikon yang ada di `public/icons/`; `theme_color` `#f5f2ec` di `index.html` (pink pastel jadi latar utama setelah app dimuat).
- Service worker `side-two-v4`: shell + font di-cache, navigasi network-first, `/api/*` tidak di-cache, fallback `/offline.html` saat offline.
- Font Plus Jakarta Sans di-self-host di `public/fonts/` (tanpa request ke Google Fonts). Manifest: `id`, `display_override`, `screenshots`, `theme_color` `#f5f2ec`; ikon 192/512/maskable/apple-touch memakai logo vinyl "SIDE TWO".