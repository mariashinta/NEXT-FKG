# 07. Debugging database dan layanan

## Batas cakupan

Tidak ada PostgreSQL, Supabase, aplikasi backend, atau migration ledger yang dijalankan oleh repo. Repo memuat prototipe UI statis, bukan layanan aplikasi yang tersambung ke database. Query interaktif, pemeriksaan skema, dump, restore, pemeriksaan health aplikasi, dan diagnosis koneksi database belum dapat dilakukan. Jangan mengarahkan query ke proyek Supabase atau database lain tanpa konfigurasi lingkungan yang disahkan.

## Pemeriksaan MinIO lokal

1. Daftar layanan yang diketahui Compose:

   ```bash
   docker compose config --services
   ```

2. Periksa status container:

   ```bash
   docker compose ps
   ```

3. Baca log MinIO dan inisialisasi bucket:

   ```bash
   docker compose logs --tail=200 minio minio-init
   ```

4. Lihat pemakaian image dan volume Docker pada host:

   ```bash
   docker system df --verbose
   ```

5. Jika proses container perlu dimulai ulang, pertahankan volume dengan menjalankan:

   ```bash
   docker compose restart minio
   ```

Konsol lokal berada di `http://localhost:9001`. Endpoint S3 lokal berada di `http://localhost:9000`. Gunakan kredensial yang tertulis di bagian [deployment awal](03-initial-deployment.md).

## Backup, restore, dan ukuran database

Backup serta restore MinIO belum dikonfigurasi. Tidak ada tujuan backup, jadwal, retensi, atau bukti uji pemulihan. Database tidak tersedia, sehingga dump, restore, ukuran tabel, dan inspeksi ledger migrasi tidak berlaku.

Sebelum data nyata atau bersama disimpan, tetapkan tujuan backup di luar host, kredensial terpisah, retensi, dan uji pemulihan untuk database serta objek. Prosedur penghapusan volume hanya dijelaskan di [reset database dan data lokal](06-database-reset.md).

## Pemulihan umum

Jika MinIO gagal:

1. Periksa log dengan `docker compose logs --tail=200 minio minio-init`.
2. Periksa status dengan `docker compose ps`.
3. Jalankan kembali layanan menggunakan `docker compose up -d` tanpa menghapus volume.
4. Jika kegagalan berlanjut, simpan log dan eskalasi kepada pemilik layanan yang ditetapkan. Pemilik operasional belum dicatat.
