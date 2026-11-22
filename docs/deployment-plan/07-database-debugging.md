# 07. Debugging database dan layanan

## Batas cakupan

Stack lokal menjalankan PostgreSQL/Auth Supabase dan SeaweedFS. Migrasi Drizzle menyediakan profil, master data, kelas, peserta, dan penugasan; repository CRUD aplikasi, dump/restore, dan deployment belum tersedia. Gunakan hanya konfigurasi loopback lokal; jangan mengarahkan perintah ke proyek remote.

## Pemeriksaan Supabase lokal

1. Daftar layanan yang diketahui Compose:

   ```bash
   docker compose --env-file .env.test.local -p next-fkg-test --profile test config --services
   ```

2. Periksa status container:

   ```bash
   docker compose --env-file .env.test.local -p next-fkg-test --profile test ps
   ```

3. Baca log SeaweedFS:

   ```bash
   docker compose --env-file .env.test.local -p next-fkg-test --profile test logs --tail=200 seaweedfs-test
   ```

4. Lihat pemakaian image dan volume Docker pada host:

   ```bash
   docker system df --verbose
   ```

5. Jika proses container perlu dimulai ulang, pertahankan volume dengan menjalankan:

   ```bash
   docker compose --env-file .env.test.local -p next-fkg-test --profile test restart seaweedfs-test
   ```

Periksa status Supabase test dengan `bunx supabase --workdir test/stack status`. Output status memuat key lokal; jangan menyalinnya ke issue atau log publik. Endpoint S3 test berada di `http://127.0.0.1:8334`. Jalankan `bun run test:stack:run` untuk memeriksa koneksi DB/Auth dan operasi object storage.

## Backup, restore, dan ukuran database

Backup serta restore PostgreSQL dan SeaweedFS belum dikonfigurasi. Tidak ada tujuan backup, jadwal, retensi, atau bukti uji pemulihan. Ledger Drizzle lokal tersedia, tetapi tidak ada ledger deployment produksi.

Sebelum data nyata atau bersama disimpan, tetapkan tujuan backup di luar host, kredensial terpisah, retensi, dan uji pemulihan untuk database serta objek. Prosedur penghapusan volume hanya dijelaskan di [reset database dan data lokal](06-database-reset.md).

## Pemulihan umum

Jika SeaweedFS gagal:

1. Periksa log dengan `docker compose --env-file .env.test.local -p next-fkg-test --profile test logs --tail=200 seaweedfs-test`.
2. Periksa status dengan `docker compose --env-file .env.test.local -p next-fkg-test --profile test ps`.
3. Jalankan kembali layanan menggunakan `bun run services:test:start` tanpa menghapus volume.
4. Jika kegagalan berlanjut, simpan log dan eskalasi kepada pemilik layanan yang ditetapkan. Pemilik operasional belum dicatat.
