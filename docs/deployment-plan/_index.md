# Runbook Deployment NEXT

**Versi:** 0.1\
**Tanggal:** 2026-11-22\
**Status:** Draft berdasarkan kondisi repo saat ini\
**Cakupan:** Setup lokal MinIO. Aplikasi operasional belum memiliki deployment. Repo memuat prototipe statis di `dist/`.

Dokumen ini mencatat layanan yang benar-benar tersedia di repo. Spesifikasi Supabase, aplikasi Next.js, runner migrasi, reset API, dan hosting produksi adalah rancangan yang belum diwujudkan.

## Bagian

1. [Lingkungan](01-environments.md)
2. [Infrastruktur](02-infrastructure.md)
3. [Deployment awal](03-initial-deployment.md)
4. [Pembaruan](04-release-updates.md)
5. [Rollback](05-rollback.md)
6. [Reset database dan data lokal](06-database-reset.md)
7. [Debugging database dan layanan](07-database-debugging.md)

## Temuan utama

- Compose hanya menjalankan MinIO dan inisialisasi bucket `arsip-bucket`.
- Tidak ada aplikasi operasional, database, stack test/QA, pipeline deploy, image aplikasi, proxy, TLS, backup terjadwal, atau prosedur rollback.
- Kredensial root MinIO tertanam sebagai nilai tetap di Compose. Jangan gunakan konfigurasi ini pada host bersama atau host yang dapat diakses jaringan.
- Tidak tersedia runner migrasi atau seed yang memenuhi syarat untuk instruksi operasional. Perintah migrasi dan seed tidak dicantumkan sebagai langkah yang dapat dijalankan.
- Produksi belum ditetapkan dan tidak ada lingkungan produksi yang boleh di-reset.
