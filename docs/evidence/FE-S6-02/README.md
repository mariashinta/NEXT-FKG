# Bukti visual FE-S6-02

Tangkapan layar Chromium untuk Login, dibandingkan dengan
[prototipe `dist`](../../../dist/screens/login.html) pada lebar 1440, 900, dan
390 px. Gambar diambil dari build produksi yang dilayani stack uji.

| Berkas | Lebar | Isi |
| --- | --- | --- |
| `login-1440.png` | 1440 x 900 | Panel identitas dan form berdampingan |
| `login-900.png` | 900 x 900 | Dua kolom dengan panel identitas selebar 486 px |
| `login-390.png` | 390 x 900 | Satu kolom, panel identitas disembunyikan |
| `login-900-error.png` | 900 x 900 | Pesan kredensial umum di atas field |
| `login-900-focus.png` | 900 x 900 | Fokus keyboard pada field surel |

## Pemeriksaan

- 1440 dan 900 px: panel identitas dan form berada pada dua kolom, tanpa
  overflow halaman.
- 390 px: panel identitas tersembunyi, form satu kolom, dan lebar form tetap di
  dalam viewport.
- Keyboard: Tab mencapai surel, kata sandi, lalu tombol Masuk dengan cincin
  fokus yang terlihat.
- Kredensial salah: pesan umum tampil dan URL tetap `/login`.
- Tanpa JavaScript: formulir tetap dikirim dengan POST, kredensial benar membuka
  `/dashboard`.
- Keadaan pemuatan dan validasi klien tetap memakai perilaku form yang sudah ada
  dan dicakup tes unit `login-form.test.tsx`.

## Selisih yang disengaja dari mockup

- Tombol "Lihat" pada kata sandi tidak ditambahkan karena kartu ini
  mempertahankan kontrol dan perilaku form yang sudah ada.
- Catatan akun demo pada mockup tidak ditampilkan karena build produksi tidak
  memakai kredensial demo.
- Tinggi kontrol 44 px, label 11 px, dan teks input 16 px dipakai agar target
  sentuh dan keterbacaan tetap terjaga; mockup memakai kontrol sekitar 33 px
  dan label 10 px.
