# Profil performa AC-UMUM.04

Dokumen ini mencatat cara mengukur waktu tanggap alur utama, hasil terakhir, dan
keterwakilan lingkungan uji. Target berasal dari [PRD §4](../requirements/PRD.md#4-non-functional-requirements)
dan [NFR §8.1](../technical-specs/08-non-functional-requirements.md#81-performa-dan-kapasitas):
maksimum 2 detik untuk transaksi standar, maksimum 5 detik untuk query ekspor atau
laporan, serta dukungan setidaknya 200 pengguna konkuren.

## 1. Cara menjalankan

Jalankan stack uji terlebih dahulu, lalu dua suite terpisah:

```bash
bun run services:test:start
bun run test:stack:perf:run
bun run test:stack:load:run
bun run services:test:stop
```

`test:stack:perf:run` mengukur daftar, rincian, CRUD, ekspor, dan transfer.
`test:stack:load:run` hanya memprofilkan beban 200 pembaca konkuren. Keduanya
memakai fixture sintetis sendiri dan membersihkannya setelah selesai. Jalankan
suite secara terpisah, tanpa suite lain atau proses berat lain di mesin yang
sama, agar angka tidak tercampur.

Gunakan `--reporter=verbose` pada Vitest untuk melihat ringkasan p50, p95,
maksimum, error rate, dan target per operasi.

## 2. Dataset dan lingkungan

| Aspek | Nilai |
| --- | --- |
| Mesin | Apple M1, 8 GB RAM, macOS 15.7.8, arm64 |
| Runtime | Node.js 24.22.3, Bun 1.4.5, Vitest 5.1.2 |
| Database | PostgreSQL 17.12 pada stack uji Supabase, `max_connections` 100 |
| Pool aplikasi | `max` 10 koneksi, `idle_timeout` 20 detik |
| Jaringan | Loopback, satu proses uji, tanpa TLS atau jaringan luar |
| Dataset fixture | 10 program studi, 6 semester (2 aktif), 10 mata kuliah, 20 dosen, 200 mahasiswa, 20 kelas, 10 mahasiswa per kelas, nilai tersimpan pada kelas utama |
| Beban konkuren | 200 operasi baca paralel dalam satu proses (daftar kelas lalu rincian kelas per pengguna) |

## 3. Hasil pengukuran

Diambil 10 Desember 2026 dari dua kali run berturut-turut. Angka di bawah berasal
dari run kedua; run pertama tetap berada di bawah target yang sama.

### 3.1 Baca dan tulis standar (target 2.000 ms)

| Operasi | p50 | p95 | Maks | Error |
| --- | ---: | ---: | ---: | ---: |
| Daftar program studi | 3,5 ms | 4,8 ms | 5,7 ms | 0% |
| Daftar kelas | 10,2 ms | 11,6 ms | 11,8 ms | 0% |
| Daftar mahasiswa | 4,4 ms | 5,0 ms | 5,0 ms | 0% |
| Daftar dosen | 3,2 ms | 4,3 ms | 4,4 ms | 0% |
| Rincian program studi | 3,6 ms | 3,9 ms | 4,1 ms | 0% |
| Rincian kelas | 5,1 ms | 8,0 ms | 10,4 ms | 0% |
| Rincian lembar nilai | 3,9 ms | 4,5 ms | 4,6 ms | 0% |
| Daftar ringkasan arsip | 6,0 ms | 6,5 ms | 6,7 ms | 0% |
| Ringkasan dasbor operasional | 11,8 ms | 13,2 ms | 17,0 ms | 0% |
| CRUD program studi: buat | 3,4 ms | 8,1 ms | 8,1 ms | 0% |
| CRUD program studi: ubah | 5,2 ms | 32,0 ms | 32,0 ms | 0% |
| CRUD program studi: hapus | 4,9 ms | 52,4 ms | 52,4 ms | 0% |
| Simpan nilai dan baca revisi | 10,9 ms | 16,0 ms | 16,0 ms | 0% |

### 3.2 Ekspor dan laporan (target 5.000 ms)

Durasi render diukur sampai handler siap mengirim respons; durasi transfer
diukur saat badan respons dibaca. Pemisahan ini menunjukkan bahwa biaya ekspor
berada pada render, bukan transfer.

| Ekspor | Render p95 | Transfer p95 | Total p95 | Total maks | Error |
| --- | ---: | ---: | ---: | ---: | ---: |
| DHK PDF | 71,2 ms | 0,1 ms | 71,3 ms | 71,3 ms | 0% |
| DHK XLSX | 17,0 ms | 0,0 ms | 17,0 ms | 17,0 ms | 0% |
| DHUN PDF | 36,1 ms | 0,0 ms | 36,1 ms | 36,1 ms | 0% |
| Formulir nilai terisi PDF | 50,1 ms | 0,1 ms | 50,2 ms | 50,2 ms | 0% |
| Rekap arsip CSV | 21,1 ms | 0,0 ms | 21,1 ms | 21,1 ms | 0% |

### 3.3 Beban 200 pengguna konkuren

| Profil | Sampel | p50 | p95 | Maks | Error | Target |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 200 pembaca paralel (daftar dan rincian kelas) | 200 | 777,3 ms | 861,2 ms | 866,6 ms | 0% | 2.000 ms |

Run pertama mencatat p95 1.062,4 ms dan maksimum 1.070,2 ms, juga tanpa error.
Antrean pool 10 koneksi terlihat dari p50 yang naik menjadi ratusan milidetik,
tetapi seluruh permintaan selesai di bawah target.

## 4. Keterwakilan lingkungan uji

Yang terwakili:

- Biaya query dan render pada data layer dengan RLS aktif, ukuran dataset
  sintetis, dan batas pool aplikasi yang sama dengan konfigurasi server.
- Pemisahan biaya render dan transfer pada batas handler unduhan.
- Perilaku antrean saat 200 permintaan baca masuk bersamaan.

Yang belum terwakili:

- Latensi jaringan, TLS, perangkat pengguna, dan 200 sesi browser nyata.
- Lebih dari satu instans aplikasi, load balancer, serta kapasitas CPU dan RAM
  produksi.
- Biaya autentikasi dan middleware penuh; pengukuran handler memakai otorisasi
  yang sudah terselesaikan agar durasi render dan transfer dapat dipisahkan.
- Transfer objek Arsip dari SeaweedFS; ekspor yang diukur dirender di memori.

Karena itu angka ini adalah batas bawah latensi data layer dan sinyal kapasitas,
bukan bukti bahwa 200 pengguna nyata terlayani pada lingkungan produksi.
Validasi kapasitas dengan lingkungan dan profil beban yang representatif tetap
diperlukan sebelum penggunaan operasional, sesuai NFR §8.1.

## 5. Jalur yang diperbaiki

Tidak ada jalur yang melampaui target pada pengukuran awal, sehingga tidak ada
perbaikan produksi yang diterapkan pada kartu BE-S5-04. Pengukuran ulang setelah
suite final dijalankan mengonfirmasi angka yang sama. Suite tetap akan gagal bila
suatu operasi melewati ambang 2 detik atau 5 detik, atau menghasilkan error.
