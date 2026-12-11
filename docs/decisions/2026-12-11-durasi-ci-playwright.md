# Durasi gate Playwright pada CI

Tanggal: 2026-12-11

## Pengukuran

Sumber: run [48686890427](https://github.com/mariashinta/NEXT-FKG/actions/runs/48686890427), job `quality` berdurasi 27 menit dengan 22,5 menit di antaranya pada langkah `Run Playwright suite`.

| Tahap | Durasi |
| --- | --- |
| Checkout, setup Node/Bun, cache | 13 s |
| Install dependensi dan `complete-check` | 96 s |
| Install browser Playwright | 42–48 s, terdiri dari 33 s paket sistem dan 15 s unduhan binary |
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
| Q1 | Apakah browser Playwright di-cache? | Ya, `~/.cache/ms-playwright` dengan kunci `bun.lock`. | Binary hanya berubah saat `@playwright/test` naik; unduhan 15 s per run hilang. Pemasangan paket sistem tetap berjalan sehingga langkah ini turun dari 48 s menjadi sekitar 33 s. |
| Q2 | Bagaimana menangani kegagalan `apt` dari sumber Microsoft? | Hapus sumber apt yang memuat `packages.microsoft.com` sebelum `playwright install --with-deps`. | Run [48708917908](https://github.com/mariashinta/NEXT-FKG/actions/runs/48708917908) gagal karena 403 dari sumber tersebut, lalu harus dijalankan ulang penuh (~30 menit terbuang). Sumber itu tidak lagi ada pada image run [48715235710](https://github.com/mariashinta/NEXT-FKG/actions/runs/48715235710), jadi langkah ini menjadi penjaga bila image memuatnya kembali. |
| Q3 | Apakah `workers` dinaikkan menjadi 2? | Tidak. Tetap 1. | Beberapa skenario bergantung pada state database global sehingga worker paralel saling merusak, lihat bagian berikut. |
| Q4 | Apakah project browser dipisah menjadi job paralel? | Ditunda, perlu persetujuan pemilik produk dan revisi anggaran menit runner. | Perlengkapan tiap job sekitar 4,5 menit (checkout, dependensi, `complete-check`, stack) ditambah project terlama 8,4 menit, jadi gate turun ke ~13 menit. Biayanya ~3 kali menit runner. |

## Alasan `workers` tetap 1

Diukur pada suite yang sama, beberapa skenario tidak aman dijalankan bersamaan:

| Berkas | Ketergantungan state global |
| --- | --- |
| `test/e2e/classes-information.spec.ts` | Mengharapkan pilihan Semester tepat 3 opsi; fixture lain menambah tahun ajaran. |
| `test/e2e/semesters-pagination.spec.ts` | Mengharapkan tepat 26 baris pada daftar semester. |
| `test/e2e/archive-summary-workspace.spec.ts` | Mengharapkan total ringkasan arsip `1` lalu `0` pada filter yang sama. |
| `test/e2e/fixtures/dashboard-wiring.ts` | `denyDashboardCountsRead` mencabut `SELECT` pada `academic.program_studi` untuk role runtime, sehingga semua pembacaan program selama skenario itu gagal. |

Menaikkan `workers` memerlukan isolasi data per worker (database atau skema terpisah) atau memindahkan skenario di atas ke mode serial. Pekerjaan itu belum menjadi bagian kartu mana pun.

## Verifikasi

Hasil run pertama setelah perubahan ([48715235710](https://github.com/mariashinta/NEXT-FKG/actions/runs/48715235710)): job `quality` 26,9 menit, suite Playwright 22,3 menit, langkah instalasi browser 48 s tanpa kegagalan apt. Cache browser belum terisi pada run ini sehingga unduhan 15 s masih terjadi; selisih terhadap 27 menit sebelumnya berada dalam rentang variasi normal.

- Bandingkan durasi job `quality` pada run berikutnya setelah cache browser terisi.
- Pastikan langkah `Install Playwright browsers and system dependencies` tidak lagi gagal karena sumber apt eksternal.
