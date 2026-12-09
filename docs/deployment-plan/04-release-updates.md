# 04. Pembaruan

## Status rilis

Belum ada deployment aplikasi atau alur rilis produksi. Aplikasi belum memiliki image rilis, registry, migrasi database produksi, atau proses promosi antar lingkungan. Migrasi versioned tersedia untuk stack lokal. Bagian ini hanya mencatat cara memperbarui checkout dan layanan lokal.

## Memperbarui checkout lokal

Setelah mengambil perubahan dari Git:

```bash
bun install --frozen-lockfile
bun run complete-check
bun run test:e2e
```

Jika konfigurasi atau dependency layanan berubah, validasi keduanya dan jalankan tes layanan:

```bash
bunx supabase config validate
bunx supabase --workdir test/stack config validate
docker compose --env-file .env.local -p next-fkg-work --profile work config -q
docker compose --env-file .env.test.local -p next-fkg-test --profile test config -q
bun run services:test:start
bun run test:stack:run
```

Versi Supabase CLI berada di `package.json`/`bun.lock`; tag SeaweedFS berada di `docker-compose.yml`. Periksa release notes, pin versi yang dipilih, lalu verifikasi health DB/Auth, tes storage, build, dan browser sebelum memperbarui pin.

## Memperbarui layanan lokal

Jalankan `bun run services:work:start` atau `bun run services:test:start` setelah perubahan versi atau konfigurasi. Skrip tidak menghapus volume.

Sebelum menerapkan migrasi `0003_archive_history_recovery`, tambahkan `ARCHIVE_RECONCILER_DATABASE_URL` ke file env stack yang sudah ada. Gunakan format dari `.env.example` untuk stack kerja atau `.env.test.example` untuk stack uji. URL harus menunjuk ke database yang sama dengan URL migrasi, dengan pengguna `app_archive_reconciler` dan kata sandinya sendiri.

Untuk menyiapkan role kontrol reset `app_reset_control`, marker `ops.reset_state`, dan identitas bucket `test-archive-reset` pada stack uji, pastikan `.env.test.local` juga memuat `RESET_API_TOKEN`, `RESET_STACK_ID`, `RESET_CONTROL_DATABASE_URL`, `RESET_S3_ACCESS_KEY_ID`, dan `RESET_S3_SECRET_ACCESS_KEY` sesuai `.env.test.example`, lalu jalankan ulang `stack:render-s3 test` dan `db:provision`.

Jalankan ulang provisioning, lalu terapkan migrasi. Untuk stack kerja:

```bash
bun --env-file=.env.local run db:provision
bun --env-file=.env.local run db:migrate
```

Untuk stack uji:

```bash
bun --env-file=.env.test.local run db:provision
bun --env-file=.env.test.local run db:migrate
```

Jangan gunakan `down -v` sebagai bagian dari pembaruan rutin. Migrasi lokal berjalan maju dan memakai volume yang sudah ada.
