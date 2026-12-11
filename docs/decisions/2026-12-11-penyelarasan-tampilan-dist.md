# Penyelarasan tampilan NEXT FKG dengan `dist`

Tanggal: 2026-12-11

| # | Pertanyaan | Keputusan | Alasan |
|---|---|---|---|
| Q1 | Apa cakupan tahap pertama? | Navigasi bersama, Login, dan Dashboard. | Ketiganya menetapkan pola visual yang akan dipakai di halaman lain. |
| Q2 | Kapan tabel dan pintasan kelas dikerjakan? | Masukkan tabel kelas semester aktif dan Akses Cepat Kelas ke tahap pertama. Gunakan data aplikasi. | Kedua bagian mengisi struktur utama Dashboard dan mendukung pekerjaan admin. |
| Q3 | Acuan apa yang dipakai jika mockup dan spesifikasi UI berbeda? | Ikuti [prototipe di `dist`](../../dist/index.html) untuk layout, warna, tipografi, dan breakpoint. | `dist` adalah mockup utama proyek. |

## Penerapan dan verifikasi

- Terapkan sidebar, topbar, dan drawer melalui layout Next.js. Hubungkan navigasi ke rute produksi dan pertahankan autentikasi serta aksi keluar.
- Ikuti [mockup Login](../../dist/screens/login.html) sambil mempertahankan formulir masuk dan validasinya.
- Tampilkan ringkasan, kelas semester aktif, dan kelengkapan arsip dengan data produksi. Gunakan ulang layanan pembacaan kelas dan arsip. Tampilkan status pemuatan, data kosong, dan kegagalan pengambilan data.
- Ikuti [spesifikasi pemilih kelas](../design/UI_UX_SPECIFICATION.md#dashboard) untuk filter dan pencarian. Arahkan pintasan DHK, DHUN, Input Nilai, dan Riwayat Arsip ke tab kelas yang dipilih.
- Bandingkan tangkapan layar Login dan Dashboard dengan prototipe pada lebar 1440, 900, dan 390 px. Pertahankan akses keyboard, fokus yang terlihat, dan keterbacaan. Verifikasi proses masuk, drawer, aksi keluar, tabel, dan keempat pintasan dengan pengujian aplikasi.

## Ditunda

| Bagian | Alasan | Pengambil keputusan |
|---|---|---|
| Tampilan isi halaman Data Master, Kelas, dan Arsip | Pola visual tahap pertama perlu disetujui sebelum diterapkan ke modul lain. | Pemilik produk |
| Kontrol Pengaturan dan notifikasi pada mockup | Implementasinya memerlukan keputusan fitur tersendiri. Navigasi tahap pertama menautkan fitur yang tersedia. | Pemilik produk |
