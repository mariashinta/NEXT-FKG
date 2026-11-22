# Arsip dokumentasi NEXT-FKG

Dokumen berikut dipertahankan untuk menelusuri rancangan dan rencana terdahulu. Rujukan pekerjaan baru ada di [indeks dokumentasi aktif](../README.md).

| Arsip | Pengganti aktif |
| --- | --- |
| [Cerita pengguna terdahulu](requirements/USER_STORIES.md) | [Cerita pengguna](../business/user-story.md) |
| [AC terdahulu](requirements/ACCEPTANCE_CRITERIA.md) | [Indeks AC per sprint](../business/acceptance-criteria.md) |
| [Arsitektur terdahulu](architecture/ARCHITECTURE.md) | [Spesifikasi teknis](../technical-specs/_index.md) |
| [Skema SQL terdahulu](architecture/DATABASE_SCHEMA.md) | [Model data](../technical-specs/06-data-model.md) |
| [API terdahulu](architecture/API_SPECIFICATION.md) | [Spesifikasi API](../api-specs/_index.md) |
| [Tugas BE/FE](tasks/TASKS_BACKEND_FRONTEND.md) dan [rincian tugas per AC](tasks/TASKS_AC_BREAKDOWN.md) | [Task breakdown](../task-breakdown/_index.md) |
| [Skrip pembuat issue lama](scripts/create_github_issues.sh) | Kartu terbaru di `docs/task-breakdown/`; otomasi penggantinya belum tersedia |

Semua ID cerita dan AC pada paket kebutuhan terdahulu tersedia pada paket bisnis aktif saat pengarsipan. Isi historis tetap disimpan karena penjelasan dan urutan skenarionya dapat berbeda. Arsip arsitektur juga menyimpan rincian SQL dan alur rancangan lama; gunakan model data aktif untuk implementasi baru.

Skrip pembuat issue lama dinonaktifkan agar tidak membuat issue dari arsip tugas. SQL awal tetap berada di `scripts/schema.sql` dan `scripts/seed.sql` sampai alur migrasi/seed pengganti tersedia.
