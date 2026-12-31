# Side Two - PRD

## Ringkasan
Side Two adalah PWA album/EP generator pribadi: satu album untuk hari ini + halaman Collection untuk menyimpan album yang mau didengar dan yang sudah didengar. Tanpa login, tanpa server baru; data tersimpan lokal dan memakai proxy Deezer yang sudah ada.

## Halaman
- **Bottom nav**: hanya Today dan Collection.
- **Today** (`/`):
  - Tanggal (English), cover besar, judul, artis, tahun, Album/EP, genre.
  - Tombol utama **Open in Spotify**.
  - Sekunder: **Shuffle**, **Save**, **Listened**; **Previous** kecil; tombol **Genre** di atas cover.
  - Panel Genre: multi-select + **All genres**, tersimpan di `side-two:today-genres`. Filter sama di hari sama = album sama (disimpan di `side-two:daily-picks`, tahan perubahan katalog). Shuffle dan daily pick melewati album berstatus Listened.
  - Setelah **Listened**, album disimpan ke Listened dan layar lanjut ke album berikutnya dengan **Undo**.
  - Empty state jika filter tidak punya album/tidak ada sisa album, dengan tawaran **All genres**.
- **Collection** (`/collection`):
  - Tab **Want to listen** dan **Listened**; satu album hanya di satu tab.
  - List: cover kecil, judul, artis, tahun, tombol Spotify, pindah tab (Move), hapus (Remove) dengan **Undo**.
  - Cari judul/artis, filter genre.
  - **Add album**: cari ke Deezer lewat proxy (judul/artis), tambahkan ke Want to listen atau Listened.
  - **Find similar** per album: hingga 6 album/EP dari artis terkait Deezer, genre sama didahulukan, album Listened dilewati, label **From similar artists**, hasil di-cache lokal.
  - **Export / Import JSON**: validasi ketat, merge tanpa menimpa data yang sudah ada; file tidak valid ditolak.
- Semua alamat lama diarahkan ke `/`.

## Data & tahun
- Sumber: `public/catalog.json` (6.777 album/EP Deezer, 99 genre, tanpa duplikat) + `public/best.json` (Rolling Stone 500, hanya sumber album).
- Tahun rilis memakai tahun asli; untuk album Rolling Stone memakai tahun dataset asli, untuk katalog/Deezer tahun disembunyikan jika ada indikasi remaster/edisi/live/kompilasi/duplikat tahun berbeda.
- localStorage: `side-two:collection` (baru), `side-two:today-genres`, `side-two:daily-picks`, `side-two:similar-cache`; data lama (`side-two:profile`, `side-two:v2`, `side-two:saved-items`, dll.) tidak dihapus dan dimigrasikan aman ke koleksi baru saat pertama kali.
- GitHub Action mingguan (bisa manual) menambah rilis/artis baru dari Deezer, tidak menghapus entri lama, commit hanya jika berubah dan tidak commit saat gagal.

## Teknis
- Vite + React 19 + TypeScript, Vercel. Tema terang `#f7f5f0` / `#14233b` / aksen `#e3b866`, font Nunito, semua teks & tanggal English.
- Proxy `netlify/functions/deezer.ts` (dev/preview via `vite.config.ts`, produksi `api/deezer.ts`).
- Service worker `side-two-v37`; Today + Collection + data tetap jalan offline.