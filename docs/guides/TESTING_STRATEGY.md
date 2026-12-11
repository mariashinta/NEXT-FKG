# Strategi pengujian NEXT-FKG

## Testing philosophy

Uji perilaku yang dapat diamati dan kegagalan yang berdampak pada pengguna. Gunakan fixture deterministik serta repository yang sesuai dengan lapisan pengujian. TDD untuk perubahan perilaku mengikuti [aturan kontribusi](../../CLAUDE.md); perubahan dokumentasi diperiksa melalui konsistensi isi, perintah, dan tautan.

## Kondisi saat ini

[Konfigurasi Vitest](../../vitest.config.ts) memilih `src/**/*.test.{ts,tsx}` serta `test/unit/` dan `test/integration/`. Unit test menguji service dengan repository memori; tes integrasi mencakup handler health dan reset. Fixture bersama ada di `test/fixtures/`. Suite stack terpisah memakai Auth nyata untuk konteks RLS, sesi Auth dengan user sementara, lookup profil, dan CRUD PostgreSQL Program Studi, Semester, Mata Kuliah, serta Dosen.

[Tes stack nyata](../../test/stack/services.test.ts) berjalan terpisah dari suite default. Tes ini memvalidasi konfigurasi dan health PostgreSQL/Auth/SeaweedFS, menolak akses anonim ke bucket, menguji round-trip checksum, membedakan objek 404 dari outage koneksi, dan membersihkan objek fixture. [Tes identitas](../../test/stack/identity-rls.test.ts) membuktikan akses profil memakai Auth yang diverifikasi. Tes [penghapusan master](../../test/stack/master-data-deletion.test.ts) dan [integritas master](../../test/stack/master-data-integrity.test.ts) menguji FK `RESTRICT`, unique constraint, retensi riwayat, serta RLS delapan tabel master/kelas. [Tes Mata Kuliah](../../test/stack/master-data-courses.test.ts) membuktikan CRUD persisten, penolakan referensi kelas, dan `classCreationOptions` pada snapshot ber-RLS. [Tes Dosen](../../test/stack/master-data-lecturers.test.ts) membuktikan CRUD persisten dan FK penugasan; [tes pilihan Dosen](../../test/stack/master-data-eligible-lecturers.test.ts) memeriksa filter aktif, departemen, pencarian, dan paginasi. Tes [impor Dosen](../../test/stack/master-data-lecturer-import.test.ts) membuktikan status aktif, laporan NIP duplikat per baris, dan rollback transaksi.

[Smoke test Playwright](../../test/e2e/login-and-template.spec.ts) memeriksa formulir login, redirect halaman privat, dan penolakan unduhan templat tanpa sesi. Runner memakai Chromium lokal dan tiga engine pada CI, dengan trace/video saat gagal. Workflow CI menjalankan smoke suite pada PR; build gate menjalankan suite penuh yang juga menyertakan skenario `@heavy`.

## Perintah yang tersedia

Jalankan dari root repo:

```bash
bun run test:unit
bun run test:integration
bun run services:test:start
bun run test:stack:run
bun run test:stack:perf:run
bun run test:stack:load:run
bun run test
bun run test:e2e
```

Gunakan skrip `bun run test` untuk menjalankan Vitest. `test:stack:perf:run` mengukur waktu tanggap standar, ekspor, dan pemisahan render/transfer; `test:stack:load:run` memprofilkan 200 pembaca konkuren secara terpisah. Hasil dan keterbatasan lingkungan uji dicatat pada [profil performa](PERFORMANCE_PROFILE.md). `bun run test:e2e:full` menyertakan tes berlabel `@heavy` jika nanti tersedia. Instalasi browser dan perilaku server uji dijelaskan pada [panduan setup](SETUP_GUIDE.md#6-smoke-test-browser).

```bash
bun run check:fast
bun run complete-check
bun run check:full
```

`check:fast` menjalankan typecheck, lint, dan unit test. `complete-check` menambahkan format check, tes Vitest lengkap, dan build. `check:full` menambahkan Playwright. Skrip dalam [package.json](../../package.json) merupakan rujukan perintah aktual.

## Target pengujian berikutnya

Tambahkan pengujian perilaku mengikuti [AC per sprint](../business/acceptance-criteria.md), [task breakdown](../task-breakdown/_index.md), dan [aturan kontribusi](../../CLAUDE.md). Cakup validasi, akses Administrator, kegagalan layanan, input nilai angka/huruf, ekspor, serta riwayat arsip ketika implementasinya tersedia.

Stack test PostgreSQL, Auth, dan SeaweedFS tersedia melalui `bun run services:test:start`. Stack ini memiliki project ID, Docker network loopback, port, volume, dan bucket sendiri; hentikan dengan `bunx supabase --workdir test/stack stop` dan `docker compose --env-file .env.test.local -p next-fkg-test --profile test down`. Tes membuktikan migrasi, RLS profil/master, constraint relasional, operasi storage dasar, serta alur Auth dengan user sementara yang dibersihkan setelah selesai. Tes RLS memakai user QA yang disiapkan lewat seed. Repository CRUD aplikasi dan alur bisnis Arsip belum diuji karena belum terintegrasi.

Target coverage business logic adalah minimal 80% menurut standar proyek. Konfigurasi Vitest saat ini belum mengaktifkan pengukuran atau enforcement coverage, sehingga kelulusan tes belum membuktikan target tersebut.
