# 05. Rollback

## Status rollback saat ini

Rollback rilis aplikasi tidak tersedia karena aplikasi, image rilis, registry, dan mekanisme deployment belum ada. Compose memakai `latest` untuk MinIO serta `minio/mc`; tidak ada tag atau digest versi sebelumnya yang dicatat. Menarik ulang image tidak menjamin pemulihan ke versi yang diketahui.

Database juga belum berjalan pada repo ini. Tidak ada migrasi destruktif yang dapat dibalik, down-migration, atau prosedur pemulihan database untuk didokumentasikan. Spesifikasi teknis mengusulkan runner Drizzle, tetapi runner tersebut belum tersedia.

## Tindakan operator untuk storage lokal

1. Jika MinIO lokal tidak sehat, periksa log sebelum menyentuh volume:

   ```bash
   docker compose logs --tail=200 minio minio-init
   ```

2. Coba jalankan ulang layanan tanpa menghapus volume:

   ```bash
   docker compose up -d
   ```

3. Jangan menghapus volume sebagai langkah rollback. Volume `minio_data` menyimpan objek lokal dan tidak ada prosedur backup terverifikasi di repo.

Kontak eskalasi operasional belum ditetapkan. Tentukan pemilik storage, backup, dan pemulihan sebelum layanan ini dipakai bersama atau untuk data nyata.
