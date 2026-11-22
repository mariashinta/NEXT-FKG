# 01. Lingkungan

## Lingkungan yang tersedia

| Lingkungan | URL atau host | Tujuan | Pengelola | Status |
| --- | --- | --- | --- | --- |
| Stack kerja lokal | App `http://127.0.0.1:3000`, Supabase API `54321`, PostgreSQL `54322`, S3 `8333` | Pengembangan lokal | Pengembang yang menjalankan stack | Tersedia; aplikasi masih scaffold |
| Stack uji lokal | App `http://127.0.0.1:3100`, Supabase API `55321`, PostgreSQL `55322`, S3 `8334` | Tes integrasi dan QA lokal | Pengembang yang menjalankan stack | Tersedia; terpisah dari stack kerja |
| SIT atau UAT | Tidak ada | Belum tersedia | Belum ditetapkan | Tidak dikonfigurasi |
| Produksi | Tidak ada | Belum ditetapkan | Belum ditetapkan | Belum ada deployment |

## Batas lingkungan

1. Buat file environment contoh jika belum ada, lalu mulai stack yang diperlukan:

   ```bash
   test -f .env.local || cp .env.example .env.local
   test -f .env.test.local || cp .env.test.example .env.test.local
   test -f .env.provisioner.local || cp .env.provisioner.example .env.provisioner.local
   test -f .env.test.provisioner.local || cp .env.test.provisioner.example .env.test.provisioner.local
   bun run services:work:start
   bun run services:test:start
   ```

2. Periksa status Supabase dan Compose:

   ```bash
   bunx supabase status
   bunx supabase --workdir test/stack status
   docker compose -p next-fkg-work --profile work ps
   docker compose -p next-fkg-test --profile test ps
   ```

Stack test memiliki konfigurasi Supabase pada `test/stack/supabase/`, project ID sendiri, port berbeda, dan project Compose tersendiri. File `.env.local` dan `.env.test.local` berisi konfigurasi aplikasi; file `.env.provisioner.local` dan `.env.test.provisioner.local` berisi kredensial admin yang hanya dimuat oleh perintah provisioning dan diabaikan Git. Jangan memakai file environment atau volume kerja sebagai konfigurasi stack test. Prototipe UI statis di `dist/` bukan layanan yang diterbitkan atau dioperasikan.

Produksi secara eksplisit belum ditetapkan. Tidak ada URL, host, jadwal rilis, atau operator produksi yang dapat dicantumkan sampai infrastruktur tersebut benar-benar tersedia.
