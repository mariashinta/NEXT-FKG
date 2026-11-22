# 01. Lingkungan

## Lingkungan yang tersedia

| Lingkungan | URL atau host | Tujuan | Pengelola | Status |
| --- | --- | --- | --- | --- |
| Lokal development | Host lokal operator, MinIO API `http://localhost:9000`, konsol `http://localhost:9001` | Menjalankan MinIO untuk pengembangan lokal | Pengembang yang menjalankan Compose | Tersedia; aplikasi operasional belum ada |
| Test atau QA | Tidak ada | Belum tersedia | Belum ditetapkan | Tidak dikonfigurasi |
| SIT atau UAT | Tidak ada | Belum tersedia | Belum ditetapkan | Tidak dikonfigurasi |
| Produksi | Tidak ada | Belum ditetapkan | Belum ditetapkan | Belum ada deployment |

## Batas lingkungan

1. Dari direktori root repo, jalankan hanya stack lokal yang didefinisikan pada Compose:

   ```bash
   docker compose up -d
   ```

2. Pastikan layanan yang aktif sesuai konfigurasi lokal:

   ```bash
   docker compose ps
   ```

Repo juga memuat prototipe UI statis di `dist/`, tetapi tidak ada layanan untuk menerbitkan atau mengoperasikannya. Tidak ada konfigurasi Compose terpisah untuk test atau QA. Spesifikasi teknis mengusulkan stack lokal `test` yang terisolasi, tetapi konfigurasi tersebut belum tersedia. Jangan memakai volume atau kredensial lokal sebagai pengganti stack uji.

Produksi secara eksplisit belum ditetapkan. Tidak ada URL, host, jadwal rilis, atau operator produksi yang dapat dicantumkan sampai infrastruktur tersebut benar-benar tersedia.
