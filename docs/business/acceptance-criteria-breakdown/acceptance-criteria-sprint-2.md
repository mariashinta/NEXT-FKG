# Acceptance Criteria: Sprint 2

## User Stories in Scope

- **US-KL-001** Pembuatan Kelas: Administrator Akademik FKG
- **US-KL-002** Pendaftaran Peserta Kelas: Administrator Akademik FKG
- **US-KL-003** Penugasan Dosen: Administrator Akademik FKG
- **US-KL-004** Ringkasan dan Pencarian Kelas: Administrator Akademik FKG

---

## US-KL-001: Pembuatan Kelas (Administrator Akademik FKG)

### AC-KL-001.01: Membuat kelas dengan nama otomatis berdasarkan jenjang, prodi, dan angkatan

```gherkin
Given semester aktif, program studi, dan mata kuliah terkait tersedia
When Administrator memilih Program Studi, memilih Tahun Angkatan dari dropdown, lalu menyimpan kelas
Then nama kelas dibuat dengan format <jenjang> - <kode program studi> - <tahun angkatan> (contoh: kode prodi master S2-MIKG ditampilkan sebagai S2 - MIKG - 2026)
  And nama tersebut tampil tanpa kode KLS- terpisah
  And nama kelas serta tahun angkatan tersimpan bersama mata kuliah, program studi, dan semester yang dipilih
```

### AC-KL-001.02: Menolak kelas tanpa data wajib

```gherkin
Given belum ada semester aktif atau data wajib kelas belum lengkap
When Administrator menyimpan kelas
Then sistem tidak membuat kelas
  And menjelaskan data yang perlu dilengkapi
```

### AC-KL-001.03: Menampilkan kelas yang baru dibuat

```gherkin
Given kelas berhasil disimpan
When Administrator membuka daftar kelas
Then kelas muncul pada daftar
  And dapat dibuka ke halaman rincian
```

### AC-KL-001.04: Memperbarui nama kelas saat program studi atau angkatan berubah

```gherkin
Given Administrator mengubah Program Studi atau Tahun Angkatan pada informasi kelas
When perubahan disimpan
Then nama kelas dihitung ulang mengikuti jenjang, kode program studi, dan tahun angkatan terbaru
```

---

## US-KL-002: Pendaftaran Peserta Kelas (Administrator Akademik FKG)

### AC-KL-002.01: Mendaftarkan mahasiswa dengan filter prodi dan tahun angkatan

```gherkin
Given Administrator membuka modal Tambah Peserta pada rincian kelas
When Administrator memfilter mahasiswa berdasarkan Program Studi dan Tahun Angkatan, memilih mahasiswa, lalu menyimpan
Then mahasiswa terpilih tercatat sebagai peserta kelas
```

### AC-KL-002.02: Mencegah peserta ganda

```gherkin
Given mahasiswa sudah terdaftar pada kelas
When Administrator memilih mahasiswa yang sama lagi
Then sistem mencegah pendaftaran ganda
```

### AC-KL-002.03: Menghapus peserta dari kelas

```gherkin
Given mahasiswa tercatat sebagai peserta kelas
When Administrator menghapus peserta dan menyimpan perubahan
Then mahasiswa tidak lagi tercantum
  And jumlah peserta diperbarui
```

### AC-KL-002.04: Menggunakan daftar peserta terbaru

```gherkin
Given daftar peserta kelas berubah dan perubahan tersimpan
When Administrator melihat rincian atau mengekspor dokumen
Then jumlah dan daftar peserta mencerminkan data terbaru
```

---

## US-KL-003: Penugasan Dosen (Administrator Akademik FKG)

### AC-KL-003.01: Menetapkan satu PJMK dengan filter departemen

```gherkin
Given Administrator memilih satu dosen sebagai PJMK dengan menggunakan filter departemen
When penugasan disimpan
Then dosen tampil sebagai PJMK pada rincian dan ringkasan kelas
```

### AC-KL-003.02: Menetapkan dosen pengampu dengan filter departemen

```gherkin
Given Administrator membuka pop-up Tambah Dosen Pengampu
When Administrator menggunakan filter departemen, memilih dosen, dan menyimpannya
Then semua dosen pengampu terpilih ditampilkan pada daftar penugasan kelas bersama Dosen PJMK
```

### AC-KL-003.03: Menghapus dosen pengampu dari penugasan

```gherkin
Given dosen pengampu terdaftar pada penugasan kelas
When Administrator menekan tombol Delete / Hapus pada baris pengampu
Then dosen pengampu dihapus dari penugasan kelas dan daftar langsung diperbarui
```

### AC-KL-003.04: Dosen penguji ditiadakan (Pengampu = Penguji)

```gherkin
Given penugasan tim pengajar kelas
When Administrator meninjau penugasan atau dokumen ujian/nilai
Then bagian daftar dosen penguji ditiadakan karena dosen pengampu otomatis bertindak sebagai dosen penguji
```

### AC-KL-003.05: Memperbarui dokumen setelah penugasan berubah

```gherkin
Given penugasan dosen pada kelas telah diubah dan disimpan
When Administrator melihat ringkasan atau mengekspor dokumen
Then sistem menggunakan susunan Dosen PJMK dan seluruh Dosen Pengampu terbaru
```

---

## US-KL-004: Ringkasan dan Pencarian Kelas (Administrator Akademik FKG)

### AC-KL-004.01: Menampilkan ringkasan kelas

```gherkin
Given data kelas tersedia
When Administrator membuka dasbor kelas
Then tabel menampilkan
  - kode kelas
  - mata kuliah
  - program studi
  - PJMK
  - jumlah mahasiswa
```

> Note: Sumber menyebut kolom kode kelas di sini. AC-KL-001.01 menyebut nama kelas tampil tanpa kode `KLS-` terpisah.

### AC-KL-004.02: Menyaring daftar kelas

```gherkin
Given terdapat kelas dari beberapa semester atau program studi
When Administrator memilih penyaring semester atau program studi
Then hanya kelas yang sesuai dengan penyaring ditampilkan
```

### AC-KL-004.03: Menampilkan nilai kosong dengan jelas

```gherkin
Given kelas belum memiliki PJMK atau peserta
When kelas ditampilkan pada daftar
Then kondisi tersebut terlihat jelas
  And jumlah mahasiswa menunjukkan nol bila belum ada peserta
```

### AC-KL-004.04: Menampilkan hasil tanpa kelas

```gherkin
Given tidak ada kelas yang sesuai dengan penyaring
When daftar diperbarui
Then sistem menampilkan keadaan kosong tanpa kesalahan
```
