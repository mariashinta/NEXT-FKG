# Standar coding NEXT-FKG

NEXT-FKG adalah aplikasi operasional akademik untuk Administrator Akademik FKG. Stack aktual memakai Node.js 24.22.3, Bun 1.4.5, Next.js 16.4.6 App Router, React 19, TypeScript 6 strict, Zod, Tailwind CSS 4, oxlint dengan plugin anti-slop, oxfmt, Vitest, dan Playwright. CRUD Program Studi, Semester, Mata Kuliah, dan Dosen memakai repository PostgreSQL melalui Drizzle dan RLS; operasi lain mengikuti statusnya pada indeks API. `classCreationOptions` membaca PostgreSQL dalam satu snapshot. Backend sesi Supabase Auth tersedia, sementara wiring UI dan alur bisnis Arsip masih menjadi pekerjaan terpisah. Lingkungan lokal menyediakan stack kerja dan uji yang terpisah dengan PostgreSQL/Auth Supabase serta SeaweedFS S3. Standar ini mencatat pola aktual dan keputusan pengguna tanggal 22 November 2026. Rujukan pendamping: [spesifikasi teknis](../technical-specs/_index.md), [API](../api-specs/_index.md), [aturan agen](../../AGENTS.md), dan [checklist review](../code-review-checklist/_index.md).

## Perintah verifikasi

Jalankan dari root repositori. [package.json](../../package.json) menjadi sumber perintah aktual.

| Perintah | Cakupan |
| --- | --- |
| `bun install --frozen-lockfile` | Instalasi sesuai `bun.lock` |
| `bun run typecheck` | Next.js typegen dan TypeScript tanpa emit |
| `bun run lint` | oxlint pada sumber, tes, dan skrip/config yang terdaftar |
| `bun run format:check` | oxfmt pada cakupan skrip, tidak mencakup Markdown |
| `bun run format` | Perbaikan format pada cakupan yang sama |
| `bun run test:unit` | Unit test modul dan `test/unit/` |
| `bun run test:integration` | Tes pada `test/integration/` |
| `bun run test` | Seluruh tes Vitest yang dikonfigurasi |
| `bun run build` | Build Next.js melalui skrip proyek |
| `bun run test:e2e` | Playwright ringan, Chromium lokal |
| `bun run test:e2e:full` | Menyertakan skenario `@heavy` bila tersedia |
| `bun run check:fast` | Typecheck, lint, unit test |
| `bun run complete-check` | Typecheck, lint, format check, Vitest, build |
| `bun run check:full` | Complete check dan Playwright |
| `bun run setup:hooks` | Memasang `.githooks` melalui `core.hooksPath` |

CI PR menjalankan `check:fast`, `complete-check`, Playwright, dan validasi hygiene; push ke branch utama pengembangan menjalankan `check:fast`. Target coverage bisnis 80% belum diukur atau ditegakkan oleh konfigurasi Vitest. Status implementasi dan keterbatasan tes dijelaskan dalam [strategi pengujian](../guides/TESTING_STRATEGY.md).

## Daftar isi

1. [Bahasa dan tipe](01-language-and-types.md)
2. [Penamaan](02-naming.md)
3. [Struktur dan batas modul](03-structure-and-layering.md)
4. [Ukuran dan kompleksitas](04-file-and-function-size.md)
5. [Penanganan kesalahan dan kontrak](05-error-handling.md)
6. [Konkurensi dan transaksi](06-concurrency-and-transactions.md)
7. [Dependensi dan perkakas](07-dependencies-and-tooling.md)
8. [Pengujian](08-tests.md)
9. [Keamanan dan rahasia](09-security-and-secrets.md)
10. [Komentar, commit, dan dokumentasi](10-comments-commits-and-docs.md)
11. [Pemformatan dan ketahanan tampilan](11-formatting.md)
