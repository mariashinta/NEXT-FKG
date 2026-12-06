# Migrasi

File SQL versioned dan ledger Drizzle berada di direktori ini. Jalankan `bun run db:provision` sekali untuk membuat role lokal, termasuk role terbatas `app_archive_reconciler`, lalu `bun run db:migrate` untuk menjalankan migrasi dengan `app_migrator`. URL runtime, migrasi, dan rekonsiliasi Arsip harus memakai kredensial terpisah.
