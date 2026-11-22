# 04. Pembaruan

## Pembaruan layanan yang tersedia

Belum ada rilis aplikasi. Satu-satunya image pada Compose adalah MinIO dan utilitas inisialisasi bucket. Untuk menarik image terbaru pada mesin lokal:

1. Dari root repo, tarik image yang didefinisikan Compose:

   ```bash
   docker compose pull minio minio-init
   ```

2. Terapkan image dan jalankan ulang inisialisasi bucket:

   ```bash
   docker compose up -d
   ```

3. Periksa status dan log:

   ```bash
   docker compose ps
   docker compose logs --tail=100 minio minio-init
   ```

Compose menggunakan tag `latest`, sehingga versi tidak dapat dipilih ulang secara reproducible. Digest image yang pernah berjalan, release tag, dan alur persetujuan tidak dicatat oleh repo.

## Perubahan skema database

Tidak ada database runtime atau runner migrasi. Command target seperti `bun run db:migrate` hanya tercantum dalam spesifikasi teknis dan belum tersedia sebagai script proyek. Perubahan skema tidak dapat dirilis dengan aman dari repo saat ini. Jangan menganggap dokumen desain tersebut sebagai bukti bahwa migrasi sudah dapat dijalankan.

## Pemulihan saat pembaruan storage gagal

1. Periksa status dan log:

   ```bash
   docker compose ps
   docker compose logs --tail=200 minio minio-init
   ```

2. Jalankan ulang layanan lokal:

   ```bash
   docker compose up -d
   ```

Compose tidak menetapkan versi image terdahulu. Jika image `latest` yang baru bermasalah, tidak ada rollback versi yang dapat dijamin. Catat digest image dan pin versi sebelum menggunakan storage ini untuk data bersama.

## Validasi perubahan melalui GitHub

Target alur GitHub adalah `dev` sebagai branch default dan target PR, `test` sebagai branch promosi, serta `main` sebagai branch rilis. Setelah pengaturan branch diterapkan, promosi branch menjadi alur perubahan kode, bukan bukti bahwa lingkungan dev, test, atau produksi sudah tersedia.

Workflow CI menjalankan `bun run complete-check` dan `bun run test:e2e` pada PR. Push ke `dev`, `test`, atau `main` menjalankan `bun run check:fast`. Workflow build manual dengan pilihan lingkungan validasi dan rilis GitHub menjalankan `bun run complete-check` serta `bun run test:e2e:full` pada commit yang dipilih.

Workflow build hanya memvalidasi. Repo belum menetapkan host aplikasi, secret deploy, artefak runtime, atau lingkungan produksi. Tidak ada merge atau penerbitan rilis yang otomatis melakukan deployment.
