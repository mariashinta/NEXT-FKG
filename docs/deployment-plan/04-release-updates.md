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

Jalankan `bun run services:work:start` atau `bun run services:test:start` setelah perubahan versi atau konfigurasi. Skrip tidak menghapus volume. Terapkan perubahan skema lokal melalui `bun run db:migrate` dengan environment stack yang sesuai. Tidak ada prosedur migrasi produksi atau down-migration. Jangan gunakan `down -v` sebagai bagian dari pembaruan rutin.
