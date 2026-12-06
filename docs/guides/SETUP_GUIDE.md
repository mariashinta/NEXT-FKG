# Setup lokal NEXT-FKG

Panduan ini menjalankan scaffold dan layanan lokal untuk stack kerja serta pengujian. Status fitur aplikasi ada di [README](../../README.md#status-implementasi).

## 1. Prasyarat dan instalasi

Gunakan Node.js 24.22.3 dan Bun 1.4.5 dari [.node-version](../../.node-version) dan [.bun-version](../../.bun-version). Pasang Docker dengan Compose plugin atau runtime yang kompatibel dengan Docker API. Supabase CLI 3.4.0 sudah dipin sebagai dependency proyek.

Dari root checkout:

```bash
node --version
bun --version
bun install --frozen-lockfile
test -f .env.local || cp .env.example .env.local
test -f .env.test.local || cp .env.test.example .env.test.local
test -f .env.provisioner.local || cp .env.provisioner.example .env.provisioner.local
test -f .env.test.provisioner.local || cp .env.test.provisioner.example .env.test.provisioner.local
bun run setup:hooks
```

Perintah salin hanya membuat file yang belum ada agar konfigurasi pribadi tidak tertimpa. Keempat file lokal diabaikan Git. Dua file `.env*.local` berisi konfigurasi aplikasi; file `.env*.provisioner.local` hanya dimuat oleh perintah provisioning bucket.

## 2. Konfigurasi stack

`.env.example` mengatur aplikasi, Supabase, dan SeaweedFS untuk kerja di port aplikasi `3000`, API Supabase `54321`, PostgreSQL `54322`, dan S3 `8333`. `.env.test.example` memakai port aplikasi `3100`, API Supabase `55321`, PostgreSQL `55322`, dan S3 `8334`. File `.env.provisioner.example` serta `.env.test.provisioner.example` menyimpan kredensial admin SeaweedFS bagi provisioning bucket. Tiap stack memiliki project ID, loopback network Docker, volume, dan bucket sendiri.

Untuk migrasi dan seed profil Administrator, `.env.local` dan `.env.test.local` juga memakai variabel berikut:

| Variabel | Kegunaan |
| --- | --- |
| `DATABASE_URL` | Koneksi aplikasi sebagai `app_runtime` |
| `DATABASE_MIGRATION_URL` | Koneksi migrasi dan seed sebagai `app_migrator` |
| `DATABASE_BOOTSTRAP_URL` | Koneksi lokal untuk membuat role aplikasi |
| `ARCHIVE_RECONCILER_DATABASE_URL` | Koneksi worker pemulih dengan izin terbatas pada tabel Arsip |
| `SUPABASE_AUTH_ADMIN_KEY` | Kunci server lokal untuk membuat pengguna seed |
| `DEV_SEED_ADMIN_EMAIL`, `DEV_SEED_ADMIN_PASSWORD` | Kredensial Administrator sintetis pada stack kerja |
| `QA_SEED_ADMIN_EMAIL`, `QA_SEED_ADMIN_PASSWORD` | Kredensial Administrator sintetis pada stack uji |

Gunakan kredensial terpisah untuk role runtime dan migrasi. Jangan commit URL atau kredensial dari file env lokal.

Periksa file konfigurasi tanpa menampilkan nilainya:

```bash
bun run stack:check work
bun --env-file=.env.test.local run stack:check test
```

Nilai kunci `nextfkg-*` pada file contoh adalah kredensial sintetis untuk loopback. SeaweedFS memberi aplikasi izin terbatas ke bucket yang dituju; kredensial provisioner hanya dimuat saat merender konfigurasi SeaweedFS dan membuat bucket. `bun run dev` dan `bun --env-file=.env.test.local run dev:test` tidak membaca file provisioner. Jangan gunakan nilai contoh pada lingkungan bersama atau produksi.

## 3. Menjalankan layanan

Mulai stack kerja:

```bash
bun run services:work:start
bun run dev
```

Mulai stack uji secara terpisah:

```bash
bun run services:test:start
```

Setelah stack hidup, ikuti [bagian 4](#4-postgresql-auth-dan-profil-administrator) untuk memasang hook Auth dan menjalankan tes stack.

Supabase dan SeaweedFS mengikat published ports ke loopback. Konfigurasi S3 yang memuat kredensial dibuat ke `.local/seaweedfs/` dengan izin file privat dan tidak masuk Git. Skrip provisioner membuat bucket hanya ketika S3 mengonfirmasi `404`, lalu memverifikasi kredensial runtime dapat menulis, membaca ulang checksum, dan menghapus objek probe. Kegagalan koneksi atau izin diteruskan sebagai error.

## 4. PostgreSQL, Auth, dan profil Administrator

Konfigurasikan `DATABASE_BOOTSTRAP_URL`, `DATABASE_URL`, `DATABASE_MIGRATION_URL`, `ARCHIVE_RECONCILER_DATABASE_URL`, `SUPABASE_AUTH_ADMIN_KEY`, dan kredensial seed pada file env stack yang sesuai. Untuk stack uji, siapkan skema dan akun QA setelah layanan hidup:

```bash
bun --env-file=.env.test.local run db:provision
bun --env-file=.env.test.local run db:migrate
bun run db:test-auth-hook
bun --env-file=.env.test.local run db:seed -- --profile qa
bun run test:stack:run
```

Migrasi dan seed memakai role `app_migrator`; aplikasi memakai `app_runtime`; pemulihan Arsip memakai `app_archive_reconciler`. Simpan seluruh URL koneksi dan kata sandi hanya di file env lokal yang diabaikan Git.

Untuk menjalankan aplikasi pada port loopback uji `3100`, gunakan:

```bash
bun --env-file=.env.test.local run dev:test
```

Hentikan stack setelah digunakan:

```bash
bunx supabase stop
docker compose --env-file .env.local -p next-fkg-work --profile work down
bunx supabase --workdir test/stack stop
docker compose --env-file .env.test.local -p next-fkg-test --profile test down
```

Perintah `down` mempertahankan volume. Jangan tambahkan `-v` kecuali memang ingin menghapus database atau objek pada stack itu.

## 5. Health dan konfigurasi Auth

Setelah stack kerja hidup dan environment lokal terisi, jalankan aplikasi lalu periksa health:

```bash
curl -i http://127.0.0.1:3000/health
```

Handler menguji PostgreSQL, Supabase Auth, dan bucket SeaweedFS. Respons sehat berarti koneksi layanan dapat dijangkau; hal itu belum membuktikan login, skema database aplikasi, atau alur bisnis Arsip sudah terintegrasi.

Supabase lokal mencetak URL dan key melalui:

```bash
bunx supabase status
bunx supabase --workdir test/stack status
```

Pakai URL/key dari stack yang sesuai jika mengubah `.env.local` atau `.env.test.local`. Konfigurasi app key di file contoh adalah placeholder untuk pemeriksaan health lokal, bukan kredensial akun Administrator.

## 6. Verifikasi

```bash
bun run check:fast
bun run complete-check
bun run test:e2e
```

`complete-check` menjalankan typecheck, lint, format, Vitest scaffold, dan build. Tes integrasi layanan nyata berjalan terpisah setelah stack uji dimulai dengan `bun run test:stack:run`. Playwright lokal menggunakan Chromium; pasang sekali bila belum tersedia:

```bash
bunx playwright install chromium
bun run test:e2e
```

## 7. Batas scaffold

Server-side Supabase Auth, verifikasi sesi Administrator, perlindungan halaman dan handler internal, serta wiring UI Masuk dan Keluar ke Server Actions sudah tersedia. CRUD Program Studi, Semester, Mata Kuliah, Mahasiswa, dan Dosen serta `classCreationOptions` memakai repository PostgreSQL dengan RLS; operasi operasional lain masih menggunakan scaffold atau memori. Migrasi Drizzle menyiapkan profil, master data, kelas, peserta, penugasan, dan kebijakan RLS. Alur bisnis storage Arsip masih mengikuti kartu implementasinya. Lihat [strategi pengujian](TESTING_STRATEGY.md) untuk cakupan integrasi saat ini dan [task breakdown](../task-breakdown/sprint-1.md) untuk pekerjaan berikutnya.
