# 06. Reset database dan data lokal

## Lingkungan dan izin reset

| Lingkungan | Reset database | Seed | Keadaan saat ini |
| --- | --- | --- | --- |
| Lokal development | Belum tersedia | Tidak ada runner seed dev | Compose hanya menyediakan MinIO |
| Test atau QA | Tidak tersedia | Tidak ada runner seed QA | Stack tidak dikonfigurasi |
| SIT atau UAT | Tidak tersedia | Tidak ada | Stack tidak dikonfigurasi |
| Produksi | **Dilarang** | Tidak ada | Belum ada deployment produksi |

Rancangan reset API hanya ada di spesifikasi. Aplikasi dan route `POST /admin/reset-state` belum tersedia. Tidak ada role operator, token reset, marker stack, atau database kontrol reset pada runtime saat ini.

## Definisi keadaan awal

Keadaan awal database seharusnya berarti skema pada migrasi terbaru dan dataset dev atau QA yang dipilih. Repo belum memiliki database runtime, migrasi versioned, runner, atau dataset seed dev dan QA yang dapat dijalankan melalui command stabil. Reset ke keadaan awal database belum dapat dilakukan.

## Reset data MinIO lokal

Langkah ini hanya menghapus data object storage lokal. Langkah ini tidak me-reset atau menyiapkan database.

1. Hentikan proses aplikasi yang memakai storage. Saat ini tidak ada aplikasi pada Compose.
2. Sebelum menghapus volume, salin seluruh objek `arsip-bucket` ke storage di luar volume Docker dan verifikasi hasil salin. Repo belum menentukan tujuan atau prosedur backup yang dapat dijalankan, sehingga jangan lanjutkan reset untuk data yang perlu dipertahankan.
3. Perintah berikut menghapus volume Compose, termasuk seluruh objek pada `minio_data`:

   ```bash
   docker compose down -v
   ```

4. Jalankan kembali MinIO dan inisialisasi bucket kosong:

   ```bash
   docker compose up -d
   ```

5. Periksa status layanan dan log inisialisasi:

   ```bash
   docker compose ps
   docker compose logs --tail=100 minio minio-init
   ```

Langkah migrasi dan seed tidak tersedia. Jangan menandai reset database selesai berdasarkan bucket MinIO yang kosong. Tidak ada cache aplikasi atau connection pool untuk dibersihkan karena aplikasi belum ada.

## Pemilihan seed dan jalur API

Seed `dev` dan `qa` yang deterministik, idempoten, serta terpisah belum tersedia sebagai runner. File SQL awal yang dikomit belum membuktikan bahwa dataset lengkap idempoten. Tidak ada command seed yang dapat dicantumkan.

Reset API tidak tersedia, jadi tidak ada pemanggilan `curl` yang berlaku. Reset database manual juga belum dapat dilakukan dengan aman karena database runtime, runner migrasi, dan prosedur backup belum ada. Produksi tetap dilarang untuk reset.
