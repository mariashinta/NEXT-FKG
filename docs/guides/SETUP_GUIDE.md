# Setup lokal NEXT-FKG

Panduan ini menjalankan repo yang sudah tersedia. Status fitur dan batas scaffold ada di [README](../../README.md#status-implementasi).

## 1. Prasyarat dan instalasi

Gunakan Node.js 24.22.3 dan Bun 1.4.5 dari [.node-version](../../.node-version) dan [.bun-version](../../.bun-version). Docker dengan Compose diperlukan jika menjalankan layanan lokal. Supabase CLI diperlukan hanya untuk PostgreSQL dan Auth lokal; versi CLI belum dipin oleh repo.

Dari root checkout:

```bash
node --version
bun --version
bun install --frozen-lockfile
cp .env.example .env.local
bun run setup:hooks
```

Jalankan penyalinan environment hanya saat `.env.local` belum ada agar konfigurasi pribadi tidak tertimpa. Git hooks menjalankan pemeriksaan staged files dan typecheck saat commit.

## 2. Environment

[.env.example](../../.env.example) memuat nama variabel yang dikenali [validator konfigurasi](../../src/server/config/env.ts). Nilainya adalah contoh pengembangan; ganti placeholder ketika menghubungkan layanan sungguhan.

| Variabel | Kegunaan |
| --- | --- |
| `APP_ENV` | `local`, `test`, atau `production` |
| `APP_ORIGIN`, `APP_PORT` | Origin untuk probe/uji dan port yang digunakan runner uji |
| `APP_TIME_ZONE` | Zona waktu aplikasi, default `Asia/Jakarta` |
| `DATABASE_URL` | Koneksi PostgreSQL lokal, contoh port `54322` |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | URL Auth lokal dan kunci publik yang benar dari stack lokal |
| `S3_ENDPOINT`, `S3_REGION`, `S3_FORCE_PATH_STYLE` | Konfigurasi endpoint S3 |
| `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Bucket privat dan kredensial server |
| `ENABLE_RESET_API` | Default `false`; route reset dibuat hanya untuk build uji khusus |

Next.js membaca `.env.local`. Skrip shell dan Supabase CLI tidak otomatis mengimpor file ini. Nilai environment yang diekspor oleh shell dapat menimpa nilai dalam file tersebut.

## 3. Menjalankan scaffold

```bash
bun run dev
```

Buka `http://localhost:3000/login`. Tombol login belum terhubung ke service autentikasi. Halaman dashboard dan kelas masih scaffold; handler bisnis memakai data memori dan administrator scaffold. Penyimpanan data ke PostgreSQL/S3 serta guard sesi belum terintegrasi.

Untuk port lain, berikan opsi Next.js secara eksplisit:

```bash
bun run dev --port 3001
```

Selaraskan `APP_ORIGIN` dan `APP_PORT` ketika menjalankan pengujian pada port tersebut. Scaffold dan tes unit tidak memerlukan Docker.

## 4. Layanan eksternal opsional

### MinIO yang tersedia saat ini

[Docker Compose](../../docker-compose.yml) menyediakan MinIO port `9000`, console port `9001`, serta container pembuat bucket `arsip-bucket`.

```bash
docker compose up -d
docker compose ps
docker compose logs minio-init
```

Periksa log pembuat bucket karena skrip inisialisasi belum memiliki readiness check yang kuat. Sesuaikan `.env.local` dengan Compose:

```dotenv
S3_ENDPOINT=http://127.0.0.1:9000
S3_REGION=us-east-1
S3_FORCE_PATH_STYLE=true
S3_BUCKET=arsip-bucket
S3_ACCESS_KEY_ID=minioadmin
S3_SECRET_ACCESS_KEY=miniopassword
```

Kredensial tersebut berasal dari Compose lokal. Rincian pembatasan dan operasi ada di [runbook](../deployment-plan/_index.md). Contoh environment bawaan memakai endpoint `8333` dan bucket `arsip-fkg` untuk target SeaweedFS; Compose SeaweedFS dan stack uji terisolasi belum tersedia. Mengganti environment belum menghubungkan repository bisnis memori ke penyimpanan sungguhan.

### PostgreSQL dan Auth lokal

Repo sudah memiliki [konfigurasi Supabase](../../supabase/config.toml). Dengan Docker dan Supabase CLI yang terpasang:

```bash
supabase start
supabase status
```

Gunakan URL dan kunci publik lokal dari output CLI untuk mengisi `DATABASE_URL`, `SUPABASE_URL`, dan `SUPABASE_PUBLISHABLE_KEY`. Port yang dikonfigurasi adalah `54322` untuk PostgreSQL, `54321` untuk API, dan `54323` untuk Studio. Kunci `local-placeholder` bukan kredensial Auth yang berfungsi.

Migrasi dan seed terkelola belum tersedia. [schema.sql](../../scripts/schema.sql) dan [seed.sql](../../scripts/seed.sql) adalah referensi SQL awal; jangan memperlakukannya sebagai migrasi resmi. Implementasi berikutnya mengikuti [model data](../technical-specs/06-data-model.md) serta kartu [Sprint 1](../task-breakdown/sprint-1.md).

### Pemeriksaan dependensi

Ketika server berjalan:

```bash
curl -i http://localhost:3000/health
```

Handler menguji PostgreSQL, Auth, dan bucket S3 sungguhan. Respons `503` menunjukkan dependensi belum sehat atau belum dikonfigurasi. Respons sehat hanya membuktikan konektivitas probe; integrasi alur bisnis masih perlu dibangun.

## 5. Verifikasi dan build

```bash
bun run check:fast
bun run complete-check
```

`check:fast` menjalankan typecheck, lint, dan unit test. `complete-check` menambahkan format check, seluruh tes Vitest, dan build. Gunakan `bun run test`, karena skrip proyek memilih Vitest.

```bash
bun run build
bun run start
```

Build default disimpan di `.next/`. Build uji khusus menggunakan `.next-test/` dan menambahkan route reset sementara; kontraknya ada di [konfigurasi lingkungan](../technical-specs/11-environment-configuration.md). Skrip build membaca environment proses untuk memilih build uji.

## 6. Smoke test browser

Pasang browser Playwright sekali jika belum tersedia:

```bash
bun x playwright install chromium
bun run test:e2e
```

Runner lokal memakai Chromium. Global setup memulai server pengembangan jika origin loopback belum merespons, dan teardown menghentikan server yang dibuatnya. Smoke test saat ini membuka halaman login dan mengunduh templat CSV; belum membuktikan login Supabase atau CRUD persisten. CI dikonfigurasi untuk Chromium, Firefox, dan WebKit, tetapi workflow GitHub Actions belum tersedia.

## 7. Sebelum mengerjakan kartu

Baca [indeks dokumentasi](../README.md), kartu di [task breakdown](../task-breakdown/_index.md), AC yang dirujuk, serta [CLAUDE.md](../../CLAUDE.md). Gunakan [dist/](../../dist/) untuk referensi UI. Dokumen di [archive/](../archive/README.md) menjelaskan rancangan lama.
