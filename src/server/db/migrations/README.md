# Migrasi

File SQL versioned dan ledger Drizzle berada di direktori ini. Jalankan `bun run db:provision` sebelum migrasi pada stack baru. Untuk stack yang belum memiliki role `app_archive_reconciler`, ikuti [prosedur pembaruan lokal](../../../../docs/deployment-plan/04-release-updates.md#memperbarui-layanan-lokal) untuk mengatur URL rekonsiliasi dan mengulangi provisioning sebelum menjalankan migrasi `0003_archive_history_recovery`. URL runtime, migrasi, dan rekonsiliasi Arsip harus memakai kredensial terpisah.
