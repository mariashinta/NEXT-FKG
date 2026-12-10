# Dokumentasi NEXT-FKG

Dokumentasi membedakan kebutuhan produk, rancangan implementasi, dan kondisi yang sudah tersedia di repo. Mulai menjalankan aplikasi melalui [README proyek](../README.md) dan [panduan setup](guides/SETUP_GUIDE.md).

## Rujukan utama

| Pertanyaan | Dokumen utama |
| --- | --- |
| Perilaku fitur dan penerimaannya | [Cerita pengguna](business/user-story.md), [AC](business/acceptance-criteria.md), [cakupan sprint](business/sprint-breakdown.md) |
| Visi produk dan sasaran nonfungsional | [PRD](requirements/PRD.md) |
| Arsitektur, model data, keamanan, dan stack target | [Spesifikasi teknis](technical-specs/_index.md) |
| Kontrak antarmuka dan status operasi | [Spesifikasi API](api-specs/_index.md) |
| Urutan implementasi dan dependensi | [Task breakdown](task-breakdown/_index.md), [tim dan proses](task-breakdown/team-and-process.md) |
| Cara menjalankan repo dan verifikasinya | [Setup](guides/SETUP_GUIDE.md), [pengujian](guides/TESTING_STRATEGY.md), [profil performa](guides/PERFORMANCE_PROFILE.md), [package.json](../package.json) |
| Layanan lokal yang sudah tersedia dan gap operasi | [Deployment plan](deployment-plan/_index.md), [Docker Compose](../docker-compose.yml) |
| Standar coding dan pemeriksaan PR | [Standar coding](coding-standard/_index.md), [checklist review](code-review-checklist/_index.md) |
| Aturan kontribusi dan agen | [CLAUDE.md](../CLAUDE.md), [AGENTS.md](../AGENTS.md) |

Dokumen bisnis menentukan perilaku fitur. Spesifikasi teknis dan API menjelaskan target implementasi; keberadaan rancangan bukan bukti fitur sudah berjalan. Kode, konfigurasi, serta hasil pengujian membuktikan kondisi aktual. Catat perbedaan sebagai gap implementasi pada kartu terkait.

## Referensi desain

- [Spesifikasi UI/UX](design/UI_UX_SPECIFICATION.md) dan [prototipe](../dist/index.html).
- [Templat cetak](templates/PRINT_TEMPLATES_SPECIFICATION.md).
- [Templat impor](templates/IMPORT_TEMPLATES_SPECIFICATION.md).

Setelah mengubah skenario di `business/acceptance-criteria-breakdown/`, jalankan dari root repo:

```bash
python3 scripts/build_ac_index.py --write
```

## Arsip

[Rancangan, kebutuhan, tugas, dan skrip terdahulu](archive/README.md) disimpan untuk penelusuran sejarah. Gunakan rujukan utama di atas untuk pekerjaan baru. SQL di `scripts/schema.sql` dan `scripts/seed.sql` tetap menjadi referensi pemetaan; migrasi Drizzle aktif mengatur profil, master data, kelas, peserta, dan penugasan.
