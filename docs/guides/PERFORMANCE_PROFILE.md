# Profil performa AC-UMUM.04

Dokumen ini mencatat cara mengukur waktu tanggap alur utama, hasil terakhir, dan
keterwakilan lingkungan uji. Target berasal dari [PRD §4](../requirements/PRD.md#4-non-functional-requirements)
dan [NFR §8.1](../technical-specs/08-non-functional-requirements.md#81-performa-dan-kapasitas):
maksimum 2 detik untuk transaksi standar, maksimum 5 detik untuk query ekspor atau
laporan, serta dukungan setidaknya 200 pengguna konkuren.

## 1. Cara menjalankan

Siapkan stack uji, skema, hook Auth, dan profil QA Administrator sesuai
[panduan setup §4](SETUP_GUIDE.md#4-postgresql-auth-dan-profil-administrator):

```bash
bun run services:test:start
bun --env-file=.env.test.local run db:provision
bun --env-file=.env.test.local run db:migrate
bun run db:test-auth-hook
bun --env-file=.env.test.local run db:seed -- --profile qa
```

Jalankan aplikasi uji dan dua suite secara terpisah. Aplikasi harus sudah
berjalan pada `APP_ORIGIN` (stack uji: `http://127.0.0.1:3100`) sebelum suite
performa dimulai. Suite menunggu hingga 120 detik untuk respons pertama, karena
request pertama pada dev server dingin dapat memicu kompilasi Next.js:

```bash
# terminal 1
bun --env-file=.env.test.local run dev:test

# terminal 2
bun run test:stack:perf:run
```

Hentikan aplikasi uji sebelum menjalankan profil beban agar angka tidak
terpengaruh proses aplikasi:

```bash
bun run test:stack:load:run
```

Hentikan stack setelah selesai:

```bash
bun run services:test:stop
```

Jalankan suite tanpa proses berat lain di mesin yang sama.

## 2. Dataset dan lingkungan

| Aspek | Nilai |
| --- | --- |
| Mesin | Apple M1, 8 GB RAM, macOS 15.7.8, arm64 |
| Runtime | Node.js 24.22.3, Bun 1.4.5, Vitest 5.1.2 |
| Aplikasi | Next.js 16.4.6 mode dev pada port 3100, sesi Administrator QA |
| Jalur transaksi standar | HTTP terautentikasi ke halaman Server Component dan HTTP Server Action |
| Jalur ekspor | Handler unduhan nyata, dipisah render dan transfer |
| Database | PostgreSQL 17.12 pada stack uji Supabase, `max_connections` 100 |
| Pool aplikasi | `max` 10 koneksi, `idle_timeout` 20 detik |
| Jaringan | Loopback, satu proses aplikasi, tanpa TLS atau jaringan luar |
| Dataset fixture | 10 program studi, 6 semester (2 aktif), 10 mata kuliah, 20 dosen, 200 mahasiswa, 20 kelas, 10 mahasiswa per kelas, nilai tersimpan pada kelas utama |
| Beban konkuren | 200 operasi baca paralel pada data layer |

## 3. Hasil pengukuran

Run yang dilaporkan: 11 Desember 2026, 00:36 WIB, dari
`bun run test:stack:perf:run` dan `bun run test:stack:load:run`. Semua angka
berikut berasal dari run tersebut; PR menunjuk dokumen ini sebagai sumber angka.

### 3.1 Transaksi standar (target 2.000 ms)

Transaksi standar diukur melalui aplikasi: halaman terautentikasi dan Server
Action dengan cookie sesi QA. Waktu mencakup autentikasi, proxy, eksekusi
Server Component atau action, dan pembacaan badan respons.

| Operasi | p50 | p95 | Maks | Error |
| --- | ---: | ---: | ---: | ---: |
| Halaman dasbor | 89,5 ms | 106,1 ms | 106,1 ms | 0% |
| Halaman daftar kelas | 110,7 ms | 468,9 ms | 468,9 ms | 0% |
| Halaman daftar mata kuliah | 81,7 ms | 129,0 ms | 129,0 ms | 0% |
| Halaman daftar program studi | 64,3 ms | 73,5 ms | 73,5 ms | 0% |
| Halaman rincian kelas | 77,7 ms | 96,8 ms | 96,8 ms | 0% |
| Halaman nilai kelas | 90,0 ms | 125,3 ms | 125,3 ms | 0% |
| Halaman verifikasi arsip | 75,7 ms | 286,0 ms | 286,0 ms | 0% |
| Action buat mata kuliah | 70,5 ms | 85,7 ms | 85,7 ms | 0% |
| Action ubah mata kuliah | 66,0 ms | 75,3 ms | 75,3 ms | 0% |
| Action hapus mata kuliah | 65,8 ms | 74,4 ms | 74,4 ms | 0% |
| Action simpan nilai | 93,8 ms | 117,6 ms | 117,6 ms | 0% |

### 3.2 Ekspor dan laporan (target 5.000 ms)

Durasi render diukur sampai handler siap mengirim respons; durasi transfer
diukur saat badan respons dibaca. Pemisahan ini menunjukkan bahwa biaya ekspor
berada pada render, bukan transfer.

| Ekspor | Tahap | p50 | p95 | Maks | Error |
| --- | --- | ---: | ---: | ---: | ---: |
| DHK PDF | Render | 54,0 ms | 56,7 ms | 56,7 ms | 0% |
| DHK PDF | Transfer | 0,0 ms | 0,1 ms | 0,1 ms | 0% |
| DHK PDF | Total | 54,1 ms | 56,8 ms | 56,8 ms | 0% |
| DHK XLSX | Render | 13,7 ms | 26,0 ms | 26,0 ms | 0% |
| DHK XLSX | Transfer | 0,0 ms | 0,0 ms | 0,0 ms | 0% |
| DHK XLSX | Total | 13,7 ms | 26,1 ms | 26,1 ms | 0% |
| DHUN PDF | Render | 32,8 ms | 35,0 ms | 35,0 ms | 0% |
| DHUN PDF | Transfer | 0,0 ms | 0,0 ms | 0,0 ms | 0% |
| DHUN PDF | Total | 32,9 ms | 35,0 ms | 35,0 ms | 0% |
| Formulir nilai terisi PDF | Render | 29,1 ms | 32,6 ms | 32,6 ms | 0% |
| Formulir nilai terisi PDF | Transfer | 0,0 ms | 0,0 ms | 0,0 ms | 0% |
| Formulir nilai terisi PDF | Total | 29,1 ms | 32,6 ms | 32,6 ms | 0% |
| Rekap arsip CSV | Render | 5,8 ms | 7,2 ms | 7,2 ms | 0% |
| Rekap arsip CSV | Transfer | 0,0 ms | 0,0 ms | 0,0 ms | 0% |
| Rekap arsip CSV | Total | 5,8 ms | 7,2 ms | 7,2 ms | 0% |

### 3.3 Beban 200 pengguna konkuren

| Profil | Sampel | p50 | p95 | Maks | Error | Target |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 200 pembaca paralel (daftar dan rincian kelas) | 200 | 483,1 ms | 556,3 ms | 562,6 ms | 0% | 2.000 ms |

Profil ini berjalan pada data layer agar antrean pool dan query terlihat tanpa
biaya 200 sesi browser. Antrean pool 10 koneksi terlihat dari p50 yang naik
menjadi ratusan milidetik, tetapi seluruh permintaan selesai tanpa error. Profil
ini bukan gerbang latensi normal karena beban 200 pengguna bersamaan berada di
luar kondisi normal yang dipakai target 2 detik.

## 4. Keterwakilan lingkungan uji

Yang terwakili:

- Transaksi standar melewati entry point aplikasi: autentikasi, proxy,
  Server Component, Server Action, origin check, work permit, dan query.
- Biaya render dan transfer ekspor pada handler unduhan nyata.
- Biaya query dan antrean pool 10 koneksi pada data layer dengan RLS aktif.

Yang belum terwakili:

- Latensi jaringan, TLS, perangkat pengguna, dan 200 sesi browser nyata.
- Lebih dari satu instans aplikasi, load balancer, serta kapasitas CPU dan RAM
  produksi.
- Transfer objek Arsip dari SeaweedFS; ekspor yang diukur dirender di memori.

Angka transaksi standar adalah batas atas yang lebih dekat ke pengguna daripada
pengukuran service langsung, tetapi belum menggantikan uji beban pada lingkungan
representatif. Validasi kapasitas 200 pengguna nyata tetap diperlukan sebelum
penggunaan operasional, sesuai NFR §8.1. Profil 200 pembaca di dokumen ini
adalah sinyal kapasitas data layer, bukan bukti kapasitas produksi.

## 5. Jalur yang diperbaiki

Tidak ada jalur yang melampaui target pada pengukuran awal, sehingga tidak ada
perbaikan produksi yang diterapkan pada kartu BE-S5-04. Pengukuran ulang setelah
suite final dijalankan mengonfirmasi angka yang sama. Suite tetap akan gagal bila
suatu operasi melewati ambang 2 detik atau 5 detik, menghasilkan error, atau
meninggalkan data benchmark.
