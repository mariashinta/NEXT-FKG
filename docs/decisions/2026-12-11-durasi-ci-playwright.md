# Durasi gate Playwright pada CI

Tanggal: 2026-12-11

## Pengukuran

Sumber: run [48686890427](https://github.com/mariashinta/NEXT-FKG/actions/runs/48686890427), job `quality` berdurasi 27 menit dengan 22,5 menit di antaranya pada langkah `Run Playwright suite`.

| Tahap | Durasi |
| --- | --- |
| Checkout, setup Node/Bun, cache | 13 s |
| Install dependensi dan `complete-check` | 96 s |
| Install browser Playwright | 48 s tanpa cache, 23 s dengan cache: 33 s paket sistem dan 15 s unduhan serta ekstraksi |
| Start stack Auth, PostgreSQL, storage | 68–83 s |
| Suite Playwright | 22,5 menit |

Waktu eksekusi test per project pada suite yang sama:

| Project | Test | Durasi test |
| --- | --- | --- |
| chromium | 52 | 6,2 menit |
| firefox | 52 | 8,0 menit |
| webkit | 51 | 8,4 menit |

## Keputusan

| # | Pertanyaan | Keputusan | Alasan |
| --- | --- | --- | --- |
| Q1 | Apakah browser Playwright di-cache? | Ya, `~/.cache/ms-playwright` dengan kunci hash `bun.lock` penuh. | Kunci cache berubah setiap kali `bun.lock` berubah, bukan hanya saat `@playwright/test` naik, sehingga unduhan dan ekstraksi 15 s hilang selama lockfile tetap. Langkah instalasi turun dari 48 s menjadi 23 s pada run dengan cache terisi. |
| Q2 | Bagaimana menangani kegagalan `apt` dari sumber Microsoft? | Hapus sumber apt yang memuat `packages.microsoft.com` sebelum `playwright install --with-deps`. | Run [48708917908](https://github.com/mariashinta/NEXT-FKG/actions/runs/48708917908) gagal karena 403 dari sumber tersebut, lalu harus dijalankan ulang penuh (~30 menit terbuang). Sumber itu tidak lagi ada pada image run [48715235710](https://github.com/mariashinta/NEXT-FKG/actions/runs/48715235710), jadi langkah ini menjadi penjaga bila image memuatnya kembali. |
| Q3 | Apakah `workers` dinaikkan menjadi 2? | Tidak. Tetap 1. | Beberapa skenario bergantung pada state database global sehingga worker paralel saling merusak, lihat bagian berikut. |
| Q4 | Apakah project browser dipisah menjadi job paralel? | Ya. Tiga job `quality` berjalan bersamaan, satu per project, masing-masing dengan stack uji sendiri. Tes HTTP smoke arsip tetap hanya pada job chromium. | Perlengkapan tiap job sekitar 4,5 menit ditambah project terlama 8,4 menit, jadi gate turun ke ~13 menit. Repositori publik sehingga tambahan menit runner tidak ditagih, dan tiap job mendapat basis data bersih sehingga ketergantungan antar project hilang. |
| Q5 | Apakah `@heavy` ikut berjalan pada ketiga job? | Tidak. Smoke arsip `@heavy` hanya pada job chromium. | Skenario itu memvalidasi permukaan HTTP arsip, bukan perilaku layout lintas browser. |
| Q6 | Server apa yang dipakai suite pada CI? | `next start` atas hasil `next build` dari `complete-check`, diaktifkan lewat `PLAYWRIGHT_SERVER_MODE=production`. Default lokal tetap `next dev`. | Job terpisah membuat tiap project menghadapi dev server yang belum mengompilasi rute apa pun. Di webkit, kompilasi saat navigasi pertama bertabrakan dengan pengalihan aplikasi dan memicu `page.goto ... interrupted by another navigation`. Mode produksi menolak origin yang sudah dipakai agar suite tidak diam-diam berjalan pada server dev yang sudah ada. |

## Alasan `workers` tetap 1

Diukur pada suite yang sama, beberapa skenario tidak aman dijalankan bersamaan:

| Berkas | Ketergantungan state global |
| --- | --- |
| `test/e2e/classes-information.spec.ts` | Mengharapkan pilihan Semester tepat 3 opsi; fixture lain menambah tahun ajaran. |
| `test/e2e/semesters-pagination.spec.ts` | Mengharapkan tepat 26 baris pada daftar semester. |
| `test/e2e/archive-summary-workspace.spec.ts` | Mengharapkan total ringkasan arsip `1` lalu `0` pada filter yang sama. |
| `test/e2e/fixtures/dashboard-wiring.ts` | `denyDashboardCountsRead` mencabut `SELECT` pada `academic.program_studi` untuk role runtime, sehingga semua pembacaan program selama skenario itu gagal. |

Menaikkan `workers` memerlukan isolasi data per worker (database atau skema terpisah) atau memindahkan skenario di atas ke mode serial. Pekerjaan itu belum menjadi bagian kartu mana pun.

## Server produksi untuk e2e

Pemecahan job mempercepat gate tetapi memberi tiap project dev server yang dingin. Pada run [48722250709](https://github.com/mariashinta/NEXT-FKG/actions/runs/48722250709), job webkit gagal dua kali berturut-turut pada `access-boundaries.spec.ts` (AC-UMUM.01) dan `class-grades.spec.ts` (AC-OP-003.*), keduanya dengan `page.goto ... interrupted by another navigation`. Test yang sama lulus pada run serial sebelumnya.

Direproduksi lokal dengan `.next` dihapus dan project webkit:

| Mode server | AC-UMUM.01 | AC-OP-003.* |
| --- | --- | --- |
| `next dev`, `.next` kosong | gagal (10,0 s) | belum dijalankan |
| `next dev` setelah rute terkompilasi | lulus pada run serial CI sebelumnya | lulus pada run serial CI sebelumnya |
| `next start` atas hasil build | lulus (1,5 s) | lulus (6,7 s) |

Karena itu CI menjalankan suite pada `next start` memakai build yang sudah dibuat `complete-check`. Mode lokal tidak berubah agar developer tidak wajib menjalankan `bun run build` lebih dulu.

## Verifikasi

Hasil run pertama setelah perubahan ([48715235710](https://github.com/mariashinta/NEXT-FKG/actions/runs/48715235710)): job `quality` 26,9 menit, suite Playwright 22,3 menit, langkah instalasi browser 48 s tanpa kegagalan apt. Cache browser belum terisi pada run ini.

Hasil run kedua dengan cache browser terisi ([48718780198](https://github.com/mariashinta/NEXT-FKG/actions/runs/48718780198)): job `quality` 26,0 menit, langkah instalasi browser 23 s. Jadi cache menghemat ~25 s dari 27 menit, sedangkan suite Playwright 21,8–22,3 menit tetap menjadi bagian terbesar.

Hasil matriks job ([48722250709](https://github.com/mariashinta/NEXT-FKG/actions/runs/48722250709)): wall clock gate 14,5 menit dengan chromium 10,2 menit, firefox 11,3 menit, dan webkit 14,2 menit pada percobaan pertama.

Hasil akhir dengan `next start` ([48729471382](https://github.com/mariashinta/NEXT-FKG/actions/runs/48729471382)): gate 10,5 menit; chromium 7,1 menit, firefox 7,6 menit, webkit 10,2 menit, ketiganya lulus.

Satu penyesuaian test diperlukan: `cross-feature-recovery.spec.ts` menunggu `waitForLoadState("networkidle")` setelah membuka Arsip, sedangkan empat request prefetch `/dashboard?_rsc=...` tidak pernah selesai pada build produksi sehingga `networkidle` tidak tercapai. Kedua penantian itu diganti dengan assertion pada tabel dan status yang sudah diperiksa skenario tersebut.

Flake sudah tercatat sebelum perubahan ini pada run [48708917908](https://github.com/mariashinta/NEXT-FKG/actions/runs/48708917908): 4 failed, 155 passed, suite 36,1 menit karena retry.

- Bandingkan durasi job `quality` pada run berikutnya untuk memastikan cache tetap terpulihkan.
- Pastikan langkah `Install Playwright browsers and system dependencies` tidak lagi gagal karena sumber apt eksternal.
