# 02. Infrastruktur

## Topologi saat ini

```text
Operator lokal
    |
    +-- Docker Compose
          |
          +-- minio, container minio-fkg
          |     +-- S3 API host port 9000
          |     +-- Console host port 9001
          |     +-- volume persisten minio_data
          |
          +-- minio-init, tugas inisialisasi bucket
                +-- membuat arsip-bucket melalui jaringan Compose
```

Tidak ada server aplikasi, PostgreSQL, Supabase Auth, proxy, atau jaringan antar VM pada konfigurasi saat ini. MinIO dan operator berjalan pada mesin yang menjalankan Docker Compose. Binding host port tidak dibatasi ke loopback dalam file Compose; firewall host menentukan akses jaringan di luar mesin.

## Komponen Compose

| Layanan | Image | Fungsi | Persistensi dan port |
| --- | --- | --- | --- |
| `minio` | `minio/minio:latest` | S3-compatible object storage | `minio_data`, port host `9000` dan `9001` |
| `minio-init` | `minio/mc:latest` | Membuat bucket `arsip-bucket` bila belum ada | Tugas inisialisasi, tanpa volume data |

Tag `latest` tidak mengunci versi. Image aktual dapat berubah ketika image baru ditarik. Compose menggunakan kredensial root `minioadmin` dan `miniopassword` yang tertulis langsung di berkas.

## Rancangan yang belum diterapkan

Dokumen teknis mengarah ke Next.js, Supabase lokal, PostgreSQL, Drizzle, dan SeaweedFS. Compose saat ini memakai MinIO dan tidak memuat komponen aplikasi atau database tersebut. Karena itu, belum ada batas jaringan lintas host, konfigurasi database, health endpoint aplikasi, registry image, reverse proxy, atau terminasi TLS untuk didokumentasikan sebagai kondisi aktual.
