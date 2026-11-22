# 02. Infrastruktur

## Topologi lokal saat ini

```text
Operator lokal
    |
    +-- Stack kerja
    |     +-- Supabase CLI project next-fkg
    |     |     +-- network next-fkg-work-loopback
    |     |     +-- API 54321, PostgreSQL 54322
    |     +-- Docker Compose profile work
    |           +-- SeaweedFS S3 127.0.0.1:8333
    |           +-- volume seaweedfs_work_data
    |           +-- bucket privat arsip-fkg
    |
    +-- Stack test
          +-- Supabase CLI workdir test/stack, project next-fkg-test
          |     +-- network next-fkg-test-loopback
          |     +-- API 55321, PostgreSQL 55322
          +-- Docker Compose profile test
                +-- SeaweedFS S3 127.0.0.1:8334
                +-- volume seaweedfs_test_data
                +-- bucket privat arsip-fkg-test
```

Server aplikasi dijalankan terpisah oleh pengembang. PostgreSQL dan Auth berjalan pada proyek Supabase lokal. Docker network khusus mengikat published ports Supabase ke `127.0.0.1`; tidak ada proxy, TLS, atau jaringan lintas VM.

## Komponen layanan

| Layanan | Versi | Fungsi | Persistensi dan port |
| --- | --- | --- | --- |
| Supabase CLI | `3.2.0` | PostgreSQL 17, Auth, API, dan alat lokal | Project ID serta port terpisah; konfigurasi test di `test/stack/supabase/` |
| `seaweedfs-work` | `chrislusf/seaweedfs:4.54` | S3 privat untuk kerja | Compose volume `seaweedfs_work_data`, host `127.0.0.1:8333` |
| `seaweedfs-test` | `chrislusf/seaweedfs:4.54` | S3 privat untuk pengujian | Compose volume `seaweedfs_test_data`, host `127.0.0.1:8334` |

Profile Compose dan nama project berbeda agar volume stack kerja dan test tidak berbagi data. Network Supabase juga berbeda per stack dan diverifikasi memiliki opsi host binding `127.0.0.1`. Konfigurasi IAM SeaweedFS dibuat di `.local/seaweedfs/`; aplikasi memakai izin terbatas ke bucket, sedangkan kredensial provisioner dipisah. Port host hanya terikat ke loopback.

## Di luar cakupan

Belum ada database aplikasi/migrasi Drizzle, registry image, reverse proxy, terminasi TLS, backup, atau pemulihan data teruji. PostgreSQL/Auth dan SeaweedFS lokal tersedia untuk memvalidasi koneksi dan adapter; stack lokal ini bukan lingkungan deployment atau backup data operasional.
