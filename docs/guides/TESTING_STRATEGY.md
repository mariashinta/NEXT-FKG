# Strategi pengujian NEXT-FKG

## Testing philosophy

Uji perilaku yang dapat diamati dan kegagalan yang berdampak pada pengguna. Gunakan fixture deterministik serta repository yang sesuai dengan lapisan pengujian. TDD untuk perubahan perilaku mengikuti [aturan kontribusi](../../CLAUDE.md); perubahan dokumentasi diperiksa melalui konsistensi isi, perintah, dan tautan.

## Kondisi saat ini

[Konfigurasi Vitest](../../vitest.config.ts) memilih `src/**/*.test.{ts,tsx}` serta `test/unit/` dan `test/integration/`. Unit test menguji service dengan repository memori; tes integrasi saat ini mencakup handler health dan reset. Fixture ada di `test/fixtures/`. Tes tersebut belum membuktikan transaksi database, RLS, sesi Supabase, atau penyimpanan objek sungguhan.

[Smoke test Playwright](../../test/e2e/login-and-template.spec.ts) memeriksa halaman login dan unduhan templat CSV. Runner memakai Chromium lokal dan tiga engine pada CI, dengan trace/video saat gagal. Konfigurasi CI browser tersedia di [playwright.config.ts](../../playwright.config.ts), tetapi workflow GitHub Actions belum dibuat.

## Perintah yang tersedia

Jalankan dari root repo:

```bash
bun run test:unit
bun run test:integration
bun run test
bun run test:e2e
```

Gunakan skrip `bun run test` untuk menjalankan Vitest. `bun run test:e2e:full` menyertakan tes berlabel `@heavy` jika nanti tersedia. Instalasi browser dan perilaku server uji dijelaskan pada [panduan setup](SETUP_GUIDE.md#6-smoke-test-browser).

```bash
bun run check:fast
bun run complete-check
bun run check:full
```

`check:fast` menjalankan typecheck, lint, dan unit test. `complete-check` menambahkan format check, tes Vitest lengkap, dan build. `check:full` menambahkan Playwright. Skrip dalam [package.json](../../package.json) merupakan rujukan perintah aktual.

## Target pengujian berikutnya

Tambahkan pengujian perilaku mengikuti [AC per sprint](../business/acceptance-criteria.md), [task breakdown](../task-breakdown/_index.md), dan [aturan kontribusi](../../CLAUDE.md). Cakup validasi, akses Administrator, kegagalan layanan, input nilai angka/huruf, ekspor, serta riwayat arsip ketika implementasinya tersedia.

Integrasi PostgreSQL, Auth, dan SeaweedFS memerlukan stack uji terisolasi. Stack tersebut masih pekerjaan [Sprint 1](../task-breakdown/sprint-1.md); Compose saat ini hanya menyediakan MinIO lokal. Jangan menganggap pengujian repository memori sebagai bukti integrasi layanan tersebut.

Target coverage business logic adalah minimal 80% menurut standar proyek. Konfigurasi Vitest saat ini belum mengaktifkan pengukuran atau enforcement coverage, sehingga kelulusan tes belum membuktikan target tersebut.
