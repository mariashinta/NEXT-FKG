# Runbook Deployment NEXT

**Versi:** 0.1\
**Tanggal:** 2026-11-22\
**Status:** Draft berdasarkan kondisi repo saat ini\
**Cakupan:** Setup lokal stack kerja dan stack uji. Aplikasi operasional belum memiliki deployment. Repo memuat prototipe statis di `dist/`.

Dokumen ini mencatat layanan lokal yang tersedia di repo. Aplikasi Next.js belum dirilis. Migrasi Drizzle dan seed profil Administrator tersedia untuk stack lokal; reset API, backup, serta hosting produksi belum diwujudkan.

## Bagian

1. [Lingkungan](01-environments.md)
2. [Infrastruktur](02-infrastructure.md)
3. [Deployment awal](03-initial-deployment.md)
4. [Pembaruan](04-release-updates.md)
5. [Rollback](05-rollback.md)
6. [Reset database dan data lokal](06-database-reset.md)
7. [Debugging database dan layanan](07-database-debugging.md)

## Temuan utama

- Supabase CLI 3.2.0 menyediakan PostgreSQL 17 dan Auth pada proyek kerja serta test dengan project ID dan port terpisah.
- Compose menjalankan SeaweedFS 4.54 pada profile kerja atau test, dengan port loopback, volume, konfigurasi akses, dan bucket privat terpisah.
- Tidak ada aplikasi operasional, pipeline deploy, image aplikasi, proxy, TLS, backup terjadwal, atau prosedur pemulihan teruji.
- File environment contoh memakai kredensial sintetis loopback; konfigurasi SeaweedFS runtime digenerate ke folder `.local/` yang diabaikan Git.
- Runner migrasi versioned dan seed profil dev/QA tersedia untuk stack lokal. Keduanya belum menjadi pipeline migrasi atau seed produksi.
- Produksi belum ditetapkan dan tidak ada lingkungan produksi yang boleh di-reset.
