# FE-S6-13 — Bukti status nilai dan kehadiran dosen

Tanggal: 2026-12-13 · AC-UI-001.13 · Prototipe lokal `dist/screens/nilai.html` dan `dist/screens/penugasan-dosen.html`.

## Cakupan bukti

| Layar | Berkas | Keadaan |
| --- | --- | --- |
| Input Nilai | `nilai-1440.png`, `nilai-900.png`, `nilai-390.png` | Dua status berbeda tersimpan setelah muat ulang; kolom **Status nilai** berada sebelum **Status penyimpanan** |
| Tab Dosen | `dosen-1440.png`, `dosen-900.png`, `dosen-390.png` | Kartu daftar hadir di atas kartu jumlah kehadiran; tombol **Unggah scan** sejajar dengan input berkas |
| Riwayat scan | `dosen-1440-saved.png` | Dua unggahan pada riwayat kelas yang sama, urut terbaru lebih dulu, tersedia kembali setelah muat ulang |
| Dialog | `dosen-dialog-1440.png` | **Pratinjau** membuka dialog dan merender berkas PDF terpilih |
| Kegagalan unggah | `dosen-upload-failure-1440.png` | Format di luar PDF/JPG/JPEG/PNG ditolak dengan pesan yang terlihat |

## Pembandingan dengan prototipe

| Aspek | Prototipe | Produksi |
| --- | --- | --- |
| Kolom status nilai | **Status nilai** sebelum **Status penyimpanan** | Sama; dropdown berisi **Belum Input**, **Sementara**, **Final** |
| Status awal | **Belum Input** | Sama |
| Final dan edit nilai | Final tetap dapat diedit | Sama; kolom **Status penyimpanan** tetap terpisah |
| Urutan kartu Dosen | Daftar hadir lalu jumlah kehadiran | Sama |
| Unggah scan | Tombol di samping input, keterangan format di bawah | Sama pada 1440, 900, dan 390 px |
| Peran dosen | PJMK dan Pengampu digabung | Sama, dipisah koma pada satu baris |
| Riwayat per kelas | Nama berkas, waktu, Pratinjau, Cetak | Sama; urutan `created_at DESC, id DESC`; aksi memakai berkas yang dipilih |
| Isi dialog | PDF pada penampil, gambar pada elemen gambar | PDF dirender sebagai halaman kanvas (PDF.js, sama dengan Arsip); gambar memakai elemen gambar |
| Aksi Cetak | Membuka berkas lalu dialog cetak | Membuka halaman `/kelas/{id}/dosen/cetak/{scanId}` di luar layout dasbor, merender seluruh halaman, lalu memanggil dialog cetak; PDF tiga halaman tercetak sebagai tiga lembar tanpa navigasi dasbor |
| Jumlah hadir | Kosong, 0, dan bilangan bulat di atas 16 | Sama; negatif dan pecahan ditolak |

Tabel pada 900 dan 390 px digulir horizontal di dalam card, mengikuti `.table-scroll` prototipe. Tidak ada kolom yang dihapus dan tidak ada tombol yang dipindahkan.

## Hasil uji

- `bun run test` — seluruh 659 tes Vitest lulus, termasuk layanan status nilai dan kehadiran dosen.
- `bun --env-file=.env.test.local run test:e2e class-grade-status-attendance.spec.ts` — lulus. Skenario menetapkan dua status berbeda, memuat ulang, mengedit nilai Final, mengunggah dua scan, membuka pratinjau dan Cetak, menyimpan 0 dan 17, menolak total negatif, memuat ulang riwayat dan rekap, memeriksa perataan tombol pada 390 px, serta memastikan kelas lain tetap kosong.
- `bun run complete-check` — lihat hasil pada PR.

## Catatan

- Pratinjau PDF memakai komponen PDF.js bersama dengan Arsip agar hasil render konsisten dan tidak bergantung pada penampil PDF bawaan peramban. Halaman Cetak memakai komponen yang sama, memakai layout cetak tanpa batas tinggi, memecah setiap kanvas ke lembar sendiri, dan memanggil dialog cetak setelah seluruh halaman selesai dirender.
- Riwayat memakai waktu PostgreSQL berpresisi mikrodetik yang diserialkan sebagai teks ISO, sehingga urutan di server dan di peramban sama untuk unggahan dalam milidetik yang sama.
- Migrasi `0004_grade_status_and_lecturer_attendance.sql` menambah `nilai_status`, `kehadiran_dosen_scan`, dan `kehadiran_dosen` dengan RLS Administrator.
