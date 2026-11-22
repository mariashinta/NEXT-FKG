# 05. Rollback

## Status rollback saat ini

Rollback rilis aplikasi belum tersedia karena belum ada image rilis, registry, atau mekanisme deployment. Tag Supabase CLI dan SeaweedFS lokal dipin, tetapi kompatibilitas data ketika menurunkan versi belum diuji. Tidak ada backup terverifikasi.

Migrasi Drizzle lokal mencakup profil, master data, kelas, peserta, dan penugasan. Tidak ada down-migration atau prosedur pemulihan database aplikasi yang dapat dijalankan; backup belum dikonfigurasi.

## Tindakan operator untuk layanan lokal

1. Jika SeaweedFS test tidak sehat, periksa log sebelum menyentuh volume:

   ```bash
   docker compose --env-file .env.test.local -p next-fkg-test --profile test logs --tail=200 seaweedfs-test
   ```

2. Coba jalankan ulang layanan tanpa menghapus volume:

   ```bash
   bun run services:test:start
   ```

3. Jangan menghapus volume sebagai langkah rollback. Volume `seaweedfs_test_data` dan volume yang dikelola Supabase menyimpan data lokal; tidak ada prosedur backup/restore yang sudah diverifikasi.

Kontak eskalasi operasional belum ditetapkan. Tentukan pemilik storage, backup, dan pemulihan sebelum layanan ini dipakai bersama atau untuk data nyata.
