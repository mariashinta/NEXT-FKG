# NEXT-FKG

Sistem operasional akademik pascasarjana dan spesialis Fakultas Kedokteran Gigi untuk Administrator Akademik. Cakupan produk meliputi data master, kelas dan penugasan dosen, nilai, ekspor DHK/DHUN, serta riwayat arsip pindai. Dosen dan mahasiswa merupakan entitas data yang dikelola Administrator.

## Status implementasi

Repo memiliki scaffold aplikasi dan stack layanan lokal terisolasi untuk kerja serta pengujian. Migrasi Drizzle menyediakan profil Administrator dan skema Data Master, Kelas, peserta, serta penugasan dengan unique constraint, FK pembatas, dan RLS. Tes stack membuktikan konteks Administrator, integritas data master, serta batas akses object storage. Backend Supabase Auth dan guard sesi pada halaman serta handler internal sudah tersedia; wiring UI Masuk dan Keluar tercatat di FE-S1-02. CRUD Program Studi, Semester, Mata Kuliah, dan Dosen serta `classCreationOptions` memakai repository PostgreSQL dengan RLS; Mahasiswa dan data operasional belum terhubung ke repository persisten. Keluaran dokumen masih contoh untuk pengembangan.

Prototipe interaktif di [dist/index.html](dist/index.html) merupakan referensi interaksi dan tampilan. Konfigurasi hosting statis di [.openai/hosting.json](.openai/hosting.json) menunjuk ke `dist/`; direktori ini dipertahankan.

## Menjalankan scaffold

Gunakan Node.js **24.22.3** dan Bun **1.4.5**, sesuai [.node-version](.node-version), [.bun-version](.bun-version), dan [package.json](package.json).

```bash
bun install --frozen-lockfile
test -f .env.local || cp .env.example .env.local
test -f .env.test.local || cp .env.test.example .env.test.local
test -f .env.provisioner.local || cp .env.provisioner.example .env.provisioner.local
test -f .env.test.provisioner.local || cp .env.test.provisioner.example .env.test.provisioner.local
bun run services:work:start
bun run dev
```

File `.env.local` dan `.env.test.local` berisi konfigurasi aplikasi. File provisioner terpisah hanya dimuat oleh perintah provisioning lokal; keempat file diabaikan Git.

Buka `http://127.0.0.1:3000/login`. Scaffold dan pengujian unit dapat dijalankan tanpa layanan eksternal. Endpoint `/health` memeriksa layanan sungguhan dan dapat mengembalikan `503` ketika dependensi belum tersedia.

Panduan [setup lokal](docs/guides/SETUP_GUIDE.md) menjelaskan stack Supabase dan SeaweedFS yang terpisah, tes layanan nyata, build, serta smoke test browser.

## Pemeriksaan

```bash
bun run check:fast
bun run complete-check
bun run test:e2e
```

`complete-check` mencakup typecheck, lint, format, seluruh tes Vitest, dan build. Playwright memerlukan browser yang telah terpasang. Detail cakupan dan keterbatasannya ada di [strategi pengujian](docs/guides/TESTING_STRATEGY.md).

## Stack dan struktur

Aplikasi memakai Next.js 16, React 19, TypeScript 6, dan Tailwind CSS 4. Runtime aplikasi adalah Node; Bun mengelola dependensi dan menjalankan skrip. Versi tepat ada di manifest dan `bun.lock`.

| Lokasi | Isi saat ini |
| --- | --- |
| `src/app/` | Halaman scaffold, layout, handler HTTP |
| `src/modules/` | Service, skema Zod, tipe, repository memori/PostgreSQL, dan unit test |
| `src/server/` | Konfigurasi, akses database, migrasi, seed, dan handler reset uji |
| `test/` | Fixture, tes unit/integrasi, dan smoke test Playwright |
| `test/stack/` | Konfigurasi layanan Supabase test dan tes PostgreSQL/Auth/S3 |
| `scripts/` | Build, Git hooks, generator indeks AC, dan SQL awal |
| `tools/oxlint/` | Plugin aturan lint proyek |
| `supabase/` | Konfigurasi PostgreSQL 17 dan Auth lokal |
| `docker-compose.yml` | SeaweedFS dengan profile kerja dan test, volume serta kredensial terpisah |
| `dist/` | Referensi prototipe HTML/CSS/JS |
| `docs/` | Kebutuhan, rancangan, tugas, panduan, dan arsip |

Supabase CLI 3.2.0 dan SeaweedFS 4.54 dipin untuk layanan lokal. Stack test memakai project ID, port, volume, dan bucket sendiri; siapkan schema dan profil QA dengan panduan [setup lokal](docs/guides/SETUP_GUIDE.md), lalu jalankan `bun run test:stack:run`. Repository domain masih memakai memori.

## Rujukan proyek

Mulai dari [indeks dokumentasi](docs/README.md). Perilaku fitur mengikuti [dokumen bisnis](docs/business/user-story.md) dan [AC per sprint](docs/business/acceptance-criteria.md): semester dapat aktif bersamaan, mata kuliah tanpa atribut SKS, dan pengampu bertindak sebagai penguji tanpa peran penguji terpisah.

- [Spesifikasi teknis](docs/technical-specs/_index.md): rancangan implementasi dan model data.
- [Spesifikasi API](docs/api-specs/_index.md): kontrak antarmuka dan status operasi.
- [Task breakdown](docs/task-breakdown/_index.md): kartu kerja dan prasyaratnya.
- [Deployment plan](docs/deployment-plan/_index.md): layanan lokal dan gap deployment.
- [Standar coding](docs/coding-standard/_index.md) dan [checklist review](docs/code-review-checklist/_index.md): aturan kontribusi dan pemeriksaan PR.
- [CLAUDE.md](CLAUDE.md) dan [AGENTS.md](AGENTS.md): aturan kontribusi dan agen.
- [Arsip dokumentasi](docs/archive/README.md): rancangan dan rencana terdahulu.
