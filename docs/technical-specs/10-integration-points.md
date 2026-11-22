# 10. Titik Integrasi

## 10.1 Layanan lokal

| Integrasi | Pemilik dan jenis dependensi | Kontrak | Kegagalan dan penanganan |
| --- | --- | --- | --- |
| PostgreSQL melalui Drizzle | Semua modul persisten, database stack lokal | Koneksi server, SQL berparameter, transaksi dan constraint. Auth dan aplikasi memakai skema masing-masing | Rollback, kode kesalahan terstruktur, health gagal saat query probe tidak dapat berjalan |
| Supabase Auth | Identitas & Akses, layanan jaringan milik stack | Email/password, pengguna terverifikasi, refresh/keluar, Admin API untuk provisioning uji | Invalid credential menjadi pesan umum. Gangguan Auth menolak akses internal dengan pesan layanan tidak tersedia. Health menandai Auth gagal |
| SeaweedFS S3 | Arsip, layanan jaringan milik stack | `put`, `head`, `open`, `delete`, dan cek bucket. Server menyimpan key objek | Journal dan pemulihan pada timeout, pratinjau gagal dengan opsi coba lagi, dan status Arsip mengikuti publikasi berhasil |
| Reset stack lokal | Operasi Sistem, adapter infrastruktur uji | Isolasi akses, jalankan migrasi, ganti akun seed, bersihkan bucket, seed data, lalu verifikasi | Pertahankan pemeliharaan dan progres persisten. Ulangi seed yang sama sampai siap |

Adapter Supabase Auth dan SeaweedFS diuji melalui port modul dengan hasil sukses, gagal, dan ambigu. Tes integrasi menjalankan operasi pada stack nyata. Drizzle memakai database nyata untuk tes integrasi constraint dan transaksi. Kontrak storage dan pemulihan ada di [Arsip](12-archive-storage.md).

## 10.2 Format dan renderer

Dokumen Operasional mengubah satu model data menjadi HTML untuk pratinjau dan Print, PDF melalui `@react-pdf/renderer`, serta XLSX melalui ExcelJS. Data Master memakai ExcelJS dan pembaca CSV UTF-8 untuk impor. Batas berkas, error parsing, dan validasi mengikuti modul pemilik. Renderer ekspor menghasilkan respons sukses setelah pembuatan berkas selesai. Jika gagal, pengguna dapat mencoba kembali. Lihat [Dokumen Operasional](13-operational-documents.md) dan [Templat Impor](../templates/IMPORT_TEMPLATES_SPECIFICATION.md).

## 10.3 Kesegaran data

Halaman dan ekspor privat membaca data terbaru dari pemilik modul. Setelah mutasi sukses, Server Action melakukan invalidasi tampilan terdampak atau UI menyegarkan data dengan hasil terverifikasi. Pemanggilan ulang ekspor membaca snapshot baru. Health dan file privat memakai `no-store`. Referensi file mengacu ke object key yang tetap untuk setiap entri riwayat. Rujukan AC-UMUM.02 dan AC-OP-004.02.
