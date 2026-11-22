# 03. Deployment awal

## Prasyarat

1. Sediakan Git, Docker Engine, dan Docker Compose plugin pada mesin lokal.
2. Checkout repo dan masuk ke direktori root `NEXT-FKG`.
3. Pastikan port lokal `9000` dan `9001` tersedia.

Instruksi ini hanya membawa object storage lokal. Repo juga berisi prototipe UI statis di `dist/`, tetapi instruksi ini tidak memasang atau menerbitkan prototipe maupun aplikasi NEXT yang operasional.

## Konfigurasi yang benar-benar dipakai

Compose mendefinisikan variabel berikut:

| Variabel | Nilai saat ini | Pemakaian |
| --- | --- | --- |
| `MINIO_ROOT_USER` | `minioadmin` | Akun root MinIO lokal |
| `MINIO_ROOT_PASSWORD` | `miniopassword` | Kata sandi root MinIO lokal |

Nilai berada langsung di Compose, bukan di secret store. Gunakan hanya untuk mesin lokal yang tidak dibagikan. Jangan membuka port MinIO ke jaringan bersama dengan kredensial ini.

README merujuk `.env.example`, tetapi template itu tidak ada di repo. Tidak ada himpunan environment variable runtime aplikasi yang bisa dipasang. Variabel target seperti `DATABASE_URL`, `SUPABASE_URL`, dan `S3_ENDPOINT` belum digunakan oleh aplikasi yang berjalan.

## Menjalankan storage lokal

1. Dari root repo, buat layanan MinIO dan bucket:

   ```bash
   docker compose up -d
   ```

2. Periksa status layanan:

   ```bash
   docker compose ps
   ```

3. Lihat log bila inisialisasi bucket belum selesai:

   ```bash
   docker compose logs --tail=100 minio minio-init
   ```

4. Buka konsol MinIO di `http://localhost:9001` dan masuk memakai kredensial lokal pada tabel di atas. Endpoint S3 lokal adalah `http://localhost:9000`; bucket yang dibuat Compose bernama `arsip-bucket`.

## Aplikasi, database, proxy, dan TLS

Belum ada image atau server aplikasi operasional untuk dijalankan. Tidak ada database runtime, kredensial bootstrap admin, command migrasi, command seed, health endpoint, reverse proxy, domain, maupun sertifikat TLS. Proses deploy aplikasi dan provisioning admin belum dapat dilakukan dari repo saat ini.

Starter SQL untuk skema dan data ada di repo, tetapi belum ada runner migrasi dan seed yang menemukan file serta kredensialnya sendiri. Karena itu, runbook ini tidak memberi instruksi menjalankan SQL secara manual. Setup database ditahan sampai runner stabil tersedia.
