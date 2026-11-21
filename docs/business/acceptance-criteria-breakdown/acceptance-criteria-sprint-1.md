# Acceptance Criteria: Sprint 1

## User Stories in Scope

- **US-AUTH-001** Akses Administrator: Administrator Akademik FKG
- **US-MD-001** Pengelolaan Program Studi: Administrator Akademik FKG
- **US-MD-002** Pengelolaan Tahun Ajaran dan Semester: Administrator Akademik FKG
- **US-MD-003** Pengelolaan Mata Kuliah: Administrator Akademik FKG
- **US-MD-004** Pengelolaan Data Mahasiswa: Administrator Akademik FKG
- **US-MD-005** Impor Massal Mahasiswa: Administrator Akademik FKG
- **US-MD-006** Pengelolaan Data Dosen: Administrator Akademik FKG
- **US-MD-007** Impor Massal Dosen: Administrator Akademik FKG

---

## US-AUTH-001: Akses Administrator (Administrator Akademik FKG)

### AC-AUTH-001.01: Masuk dengan kredensial yang benar

```gherkin
Given kredensial Administrator valid
  And Administrator berada di halaman masuk
When Administrator mengirim formulir masuk
Then sistem mengautentikasi Administrator
  And sistem membuka dasbor
```

### AC-AUTH-001.02: Menolak kredensial yang salah

```gherkin
Given kredensial Administrator tidak valid
When Administrator mencoba masuk
Then sistem menolak akses
  And pesan kesalahan tidak membocorkan apakah alamat surel atau kata sandi yang salah
```

### AC-AUTH-001.03: Melindungi halaman internal

```gherkin
Given pengguna belum terautentikasi atau sesi telah berakhir
When pengguna membuka alamat halaman internal
Then sistem meminta pengguna untuk masuk
  And sistem tidak menampilkan data internal
```

### AC-AUTH-001.04: Mengakhiri sesi Administrator

```gherkin
Given Administrator telah keluar dari sistem
When Administrator membuka kembali halaman internal
Then sistem meminta autentikasi ulang
```

---

## US-MD-001: Pengelolaan Program Studi (Administrator Akademik FKG)

### AC-MD-001.01: Membuat program studi

```gherkin
Given Administrator mengisi kode, nama, jenjang PPDGS/S2/S3, dan kapasitas yang valid
When Administrator menyimpan data
Then sistem menyimpan program studi
  And program studi muncul pada daftar
```

### AC-MD-001.02: Memperbarui program studi

```gherkin
Given program studi telah tersimpan
When Administrator mengubah data dan menyimpannya
Then daftar dan rincian menampilkan data terbaru
```

### AC-MD-001.03: Menolak data wajib yang tidak valid

```gherkin
Given kolom wajib kosong atau nilai jenjang/kapasitas tidak valid
When Administrator menyimpan data
Then sistem menolak penyimpanan
  And menunjukkan data yang harus diperbaiki
```

### AC-MD-001.04: Mencegah penghapusan program studi yang digunakan

```gherkin
Given program studi masih terhubung dengan data akademik
When Administrator mencoba menghapusnya
Then sistem menolak penghapusan
  And data yang terkait tetap tersimpan
```

---

## US-MD-002: Pengelolaan Tahun Ajaran dan Semester (Administrator Akademik FKG)

### AC-MD-002.01: Membuat semester

```gherkin
Given Administrator mengisi tahun ajaran dan tipe semester Ganjil/Genap yang valid
When Administrator menyimpan data
Then semester tersimpan dengan status yang dipilih
```

### AC-MD-002.02: Mengaktifkan semester

```gherkin
Given Administrator memilih satu semester untuk diaktifkan
When Administrator mengaktifkannya
Then semester tersebut menjadi aktif
  And semester tersedia untuk pembuatan kelas
```

### AC-MD-002.03: Mendukung lebih dari satu semester aktif

```gherkin
Given satu semester sudah berstatus aktif
When Administrator mengaktifkan semester lain
Then semester yang baru dipilih menjadi aktif
  And semester yang sebelumnya aktif tetap dapat dipertahankan aktif (mendukung multi-semester aktif secara simultan)
```

### AC-MD-002.04: Mencegah penghapusan semester yang memiliki kelas

```gherkin
Given semester masih memiliki kelas
When Administrator mencoba menghapus semester
Then sistem menolak penghapusan
  And kelas tetap tersimpan
```

---

## US-MD-003: Pengelolaan Mata Kuliah (Administrator Akademik FKG)

### AC-MD-003.01: Membuat mata kuliah (Tanpa SKS)

```gherkin
Given Administrator mengisi kode unik, nama, dan program studi yang valid (kolom SKS telah ditiadakan)
When Administrator menyimpan data
Then mata kuliah muncul pada daftar
  And mata kuliah tersedia saat pembuatan kelas
```

### AC-MD-003.02: Menolak kode atau relasi yang tidak valid

```gherkin
Given kode mata kuliah sudah digunakan atau program studi tidak valid
When Administrator menyimpan data
Then sistem menolak penyimpanan
  And menunjukkan penyebabnya
```

### AC-MD-003.03: Memperbarui mata kuliah

```gherkin
Given mata kuliah telah tersimpan
When Administrator mengubah dan menyimpan datanya
Then daftar dan rincian menampilkan data terbaru
```

### AC-MD-003.04: Mencegah penghapusan mata kuliah yang digunakan

```gherkin
Given mata kuliah sudah digunakan oleh kelas
When Administrator mencoba menghapusnya
Then sistem menolak penghapusan
  And kelas terkait tetap tersimpan
```

---

## US-MD-004: Pengelolaan Data Mahasiswa (Administrator Akademik FKG)

### AC-MD-004.01: Menambahkan mahasiswa

```gherkin
Given Administrator mengisi NIM, nama, angkatan, program studi, dan status yang valid
When Administrator menyimpan data
Then mahasiswa tersimpan
  And mahasiswa tersedia pada daftar dan pencarian
```

### AC-MD-004.02: Mencegah NIM ganda

```gherkin
Given NIM sudah digunakan mahasiswa lain
When Administrator menambah atau mengubah data mahasiswa
Then sistem menolak penyimpanan
  And menjelaskan bahwa NIM harus unik
```

### AC-MD-004.03: Memperbarui dan menghapus data mahasiswa (Aksi Ubah & Hapus)

```gherkin
Given data mahasiswa telah tersimpan pada tabel
When Administrator mengelola data mahasiswa
Then kolom aksi pada tabel hanya menampilkan tombol
  - Ubah
  - Hapus
  And tombol Ubah membuka form perbaikan data serta tombol Hapus menghapus data mahasiswa
```

### AC-MD-004.04: Mencegah penghapusan mahasiswa yang tercatat pada kelas

```gherkin
Given mahasiswa sudah terdaftar pada kelas
When Administrator mencoba menghapus data mahasiswa
Then sistem menolak penghapusan
  And riwayat kelas tetap utuh
```

---

## US-MD-005: Impor Massal Mahasiswa (Administrator Akademik FKG)

### AC-MD-005.01: Mengunduh templat mahasiswa

```gherkin
Given Administrator berada di halaman data mahasiswa
When Administrator meminta templat impor
Then sistem menyediakan berkas templat dengan kolom yang diperlukan
```

### AC-MD-005.02: Mengimpor baris mahasiswa yang valid

```gherkin
Given berkas lembar kerja atau CSV dapat dibaca dan berisi baris valid
When Administrator mengunggah berkas
Then sistem menyimpan baris valid
  And menampilkan jumlah baris berhasil dan gagal
```

### AC-MD-005.03: Melewati NIM duplikat

```gherkin
Given berkas memuat NIM yang sudah ada atau berulang di dalam berkas
When sistem memproses impor
Then sistem tidak memasukkan baris duplikat
  And laporan mencantumkan nomor baris serta alasannya
```

### AC-MD-005.04: Menolak berkas impor yang tidak valid

```gherkin
Given berkas berformat tidak didukung, rusak, atau kehilangan kolom wajib
When Administrator mengunggah berkas
Then sistem menolak impor
  And menjelaskan masalah yang perlu diperbaiki
```

### AC-MD-005.05: Menyimpan baris valid dari impor campuran

```gherkin
Given berkas memuat baris valid dan tidak valid
When impor selesai diproses
Then hanya baris valid yang disimpan
  And laporan baris gagal dapat ditinjau
```

---

## US-MD-006: Pengelolaan Data Dosen (Administrator Akademik FKG)

### AC-MD-006.01: Menambahkan data dosen (NIP, Nama, Departemen)

```gherkin
Given Administrator mengisi data dosen yang disederhanakan: NIP, nama lengkap, dan departemen (status kepegawaian & keahlian dihapus)
When Administrator menyimpan data
Then dosen tersimpan dengan status aktif
  And tersedia pada daftar serta pilihan penugasan
```

### AC-MD-006.02: Mencegah NIP ganda

```gherkin
Given NIP sudah digunakan dosen lain
When Administrator menambah atau mengubah data dosen
Then sistem menolak penyimpanan
  And menjelaskan bahwa NIP harus unik
```

### AC-MD-006.03: Memperbarui data dosen melalui pop-up (Aksi Ubah & Hapus)

```gherkin
Given data dosen telah tersimpan pada tabel
When Administrator memilih tombol Ubah pada kolom aksi (yang hanya berisi Ubah dan Hapus)
Then sistem menampilkan pop-up modal ubah data meliputi
  - NIP
  - Nama
  - Departemen
  - Status dosen (Aktif/Tidak Aktif)
  And perubahan tersimpan dengan benar ke database
```

### AC-MD-006.04: Mencegah penghapusan dosen yang ditugaskan

```gherkin
Given dosen sudah ditugaskan pada kelas
When Administrator mencoba menghapus data dosen
Then sistem menolak penghapusan
  And riwayat penugasan tetap utuh
```

---

## US-MD-007: Impor Massal Dosen (Administrator Akademik FKG)

### AC-MD-007.01: Mengunduh templat dosen

```gherkin
Given Administrator meminta templat impor dosen
When sistem menyiapkan templat
Then berkas memuat struktur kolom ringkas
  - nip
  - nama
  - departemen
```

### AC-MD-007.02: Mengimpor data dosen yang valid

```gherkin
Given berkas lembar kerja atau CSV berisi baris dosen valid
When Administrator mengunggah berkas
Then sistem menyimpan baris valid
  And menampilkan ringkasan hasil impor
```

### AC-MD-007.03: Melewati NIP duplikat

```gherkin
Given NIP sudah ada di pangkalan data atau berulang di dalam berkas
When sistem memproses impor
Then sistem melewati baris duplikat
  And laporan mencantumkan nomor baris serta alasannya
```

### AC-MD-007.04: Menolak berkas dosen yang tidak valid

```gherkin
Given format tidak didukung, berkas rusak, atau kolom wajib (nip,nama,departemen) hilang
When Administrator mengunggah berkas
Then sistem menolak impor
  And menampilkan pesan yang jelas
```
