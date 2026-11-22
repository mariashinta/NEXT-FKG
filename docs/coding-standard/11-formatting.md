## 11. Pemformatan dan ketahanan tampilan

### 11.1 Format sesuai alat

**Gunakan oxfmt dan konfigurasi repositori untuk memformat kode dalam cakupan skrip proyek.**

Alasan: reviewer berfokus pada perilaku, bukan preferensi format.

**(enforced)** `.oxfmtrc.json` menjadi sumber aturan formatter melalui `bun run format` dan `bun run format:check`. Aturan spacing tambahan mengikuti oxlint anti-slop. Jangan menyatakan Markdown sudah diperiksa oleh skrip ini, karena `docs/` tidak termasuk cakupannya. Pertahankan dua spasi di akhir baris metadata Markdown yang memerlukan line break.

```diff
- // Merapikan kode dengan preferensi editor pribadi.
+ // Jalankan perintah dari root repo:
+ // bun run format
+ // bun run format:check
```

### 11.2 Layout yang tahan variasi konten

**Pastikan layout tetap dapat digunakan saat teks panjang, jumlah elemen berubah, atau data kosong.**

Alasan: nama akademik, tabel, dan arsip tidak selalu sesuai ukuran contoh desain.

Gunakan `gap` untuk jarak, wrap pada baris flex yang dapat meluap, `min-width: 0` pada anak flex berisi teks, serta `minmax(0, 1fr)` pada track grid yang perlu menyusut. Pecah kata/URL atau truncate dengan akses ke isi lengkap. Gunakan ukuran minimum untuk konten variabel dan tombol, bukan tinggi tetap yang memotong isi. Hindari `space-between` sebagai pengganti jarak antarelemen.

Gambar memakai `max-width: 100%` dan `object-fit: cover` bila dimensinya tetap; background gambar memakai `no-repeat`. Gunakan fallback `var()` bila variabel mungkin tidak ada dan `auto-fill` untuk grid dengan jumlah elemen dinamis. Panel bergulir memakai `overflow: auto`, `scrollbar-gutter: stable` bila diperlukan, dan `overscroll-behavior: contain`. Elemen sticky pada flex/grid memakai `align-self: start`; sticky/fixed dibatasi media query tinggi viewport yang memadai. Hover hanya pada perangkat yang mendukungnya. Input minimal 16px, teks di atas gambar mempunyai latar/overlay, dan selector vendor dipisah. Dimensi tetap untuk keluaran cetak A4/F4 mengikuti kontrak dokumen, bukan layout layar dinamis.

```diff
- <div className="flex h-10 justify-between">
-   <span>{student.name}</span>
+ <div className="flex min-h-10 flex-wrap gap-3">
+   <span className="min-w-0 break-words">{student.name}</span>
```
