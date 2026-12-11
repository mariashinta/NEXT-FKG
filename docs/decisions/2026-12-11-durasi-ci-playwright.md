# Durasi gate Playwright pada CI

Tanggal: 2026-12-11

## Pengukuran

Sumber: run [48686890427](https://github.com/mariashinta/NEXT-FKG/actions/runs/48686890427), job `quality` berdurasi 27 menit dengan 22,5 menit di antaranya pada langkah `Run Playwright suite`.

| Tahap | Durasi |
| --- | --- |
| Checkout, setup Node/Bun, cache | 13 s |
| Install dependensi dan `complete-check` | 96 s |
| Install browser Playwright | 42 s |
| Start stack Auth, PostgreSQL, storage | 83 s |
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
| Q1 | Apakah browser Playwright di-cache? | Ya, `~/.cache/ms-playwright` dengan kunci `bun.lock`. | Binary hanya berubah saat `@playwright/test` naik; menghemat 40–115 s per run. |
| Q2 | Bagaimana menangani kegagalan `apt` dari sumber Microsoft? | Hapus sumber apt yang memuat `packages.microsoft.com` sebelum `playwright install --with-deps`. | Run [48708917908](https://github.com/mariashinta/NEXT-FKG/actions/runs/48708917908) gagal karena 403 dari sumber tersebut, lalu harus dijalankan ulang penuh (~30 menit terbuang). |
| Q3 | Apakah `workers` dinaikkan menjadi 2? | Tidak. Tetap 1. | Beberapa skenario bergantung pada state database global sehingga worker paralel saling merusak, lihat bagian berikut. |
| Q4 | Apakah project browser dipisah menjadi job paralel? | Ditunda, perlu persetujuan pemilik produk dan revisi anggaran menit runner. | Tiga job berjalan paralel memperkirakan waktu gate turun ke ~13–14 menit, tetapi memakai ~3 kali menit runner. |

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

- Bandingkan durasi job `quality` sebelum dan sesudah PR ini pada run pertama dan kedua setelah cache browser terisi.
- Pastikan langkah `Install Playwright browsers and system dependencies` tidak lagi memanggil `packages.microsoft.com`.
