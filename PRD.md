# Side Two — PRD (v2)

> Your taste, one layer deeper.

## 1. Ringkasan
Side Two adalah PWA pribadi untuk menemukan album, mendengarkannya di Spotify, dan mencatat apa yang kamu pikirkan. Tidak memutar lagu, tidak menebak selera, berguna tanpa login.

## 2. Prinsip
- Tujuan utama: buka, dengar, catat, lihat rak, bagikan, cadangkan.
- Satu tombol utama per layar; maksimal 3 ketukan untuk tujuan utama.
- Tanpa login tetap berguna (Hari ini, Cari, Catatan, Koleksi tersimpan di browser).
- Tanpa server/database baru; seluruh data pengguna di browser.

## 3. Layar
Navbar tiga menu: **Hari ini** (`/`), **Cari** (`/jelajah`), **Koleksi** (`/koleksi`).
`/rekomendasi` dan `/dengaran` dialihkan ke `/`.

| Layar | Isi |
| --- | --- |
| Hari ini | Cover, judul, artis, tahun, alasan. Aksi: Buka Spotify (utama), Aku sudah dengar, Simpan |
| Cari | Kotak cari musisi, "Mulai dari album ini", dua musisi mirip ("Mirip dengan {artis}"), "Lihat semua album" urut tanggal terbaru, dan "Dari dengaranmu" (maks 3 artis teratas Spotify jika login) |
| Detail | Cover, daftar lagu, Buka Spotify, Simpan, Aku sudah dengar |
| Catatan | Suka / Biasa / Tidak, satu kalimat (maks 140 karakter), Simpan ke rak; boleh dilewati |
| Koleksi | Tab "Antrean" (disimpan/queued) dan "Rak" (sudah didengar/heard); catatan bisa diubah; hapus dengan konfirmasi di dalam halaman; ekspor/impor JSON |
| Kartu bagikan | Pratinjau kartu 1080x1920, Simpan gambar / Web Share |

## 4. Data (`side-two:v2`)
```ts
type Entry = {
  album: CatalogAlbum
  status: 'queued' | 'heard'
  rating?: 'like' | 'ok' | 'dislike'
  note?: string
  addedAt: string
  heardAt?: string
}
type Store = { version: 2; entries: Record<string, Entry> }
```
- Migrasi dari kunci lama (`side-two:v1`, `side-two:saved-items`): `saved` -> `queued`, `heard` -> `heard`, `liked` -> rating `like`, `disliked` -> rating `dislike`.
- ID tanpa detail album tetap disimpan di kunci lama; kunci lama tidak pernah dihapus. Migrasi idempoten (dua kali tidak menggandakan).
- Data lama tidak boleh dihapus.

## 5. Aturan teknis
- Tanpa server/database baru. Vite + React 19 + TypeScript; deploy Vercel.
- Tanpa endpoint Spotify `recommendations`, `related-artists`, `audio-features`, atau field `genres`.
- Proxy `netlify/functions/deezer.ts` dipakai `api/deezer.ts` dan `vite.config.ts`; jangan dihapus.
- Rahasia di `.env`; jangan commit.
- "Buka Spotify" tidak menandai sudah didengar. "Aku sudah dengar" membuka Catatan dan menandai masuk Rak.

## 6. Strategi tes
- Build + lint lolos tiap fase.
- Data lama tampil setelah migrasi; migrasi dua kali tidak menggandakan.
- Muat ulang tidak mengganti album Hari ini; ganti tanggal mengganti album.
- Kosong, lambat, gagal, offline punya tampilan; teks panjang terpotong rapi.
- Kartu bagikan 1080x1920 tersimpan; ekspor, hapus data, impor kembali utuh.
- Hal yang tidak bisa diuji di lingkungan agent (HP asli, login Spotify asli, install PWA) dicatat jujur.
