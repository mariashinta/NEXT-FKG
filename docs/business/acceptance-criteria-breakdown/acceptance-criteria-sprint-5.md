# Acceptance Criteria: Sprint 5

## User Stories in Scope

- **US-DASH-001** Ringkasan Operasional: Administrator Akademik FKG

Sprint ini juga memuat empat kriteria umum yang berlaku untuk seluruh fitur.

---

## US-DASH-001: Ringkasan Operasional (Administrator Akademik FKG)

### AC-DASH-001.01: Menampilkan ringkasan saat data tersedia

```gherkin
Given Administrator membuka dasbor dan data tersedia
When dasbor selesai dimuat
Then sistem menampilkan
  - jumlah program studi
  - kelas pada semester aktif
  - mahasiswa aktif
  - ringkasan status arsip
```

### AC-DASH-001.02: Menampilkan keadaan tanpa data

```gherkin
Given belum ada semester aktif atau data untuk suatu ringkasan
When dasbor dimuat
Then sistem menampilkan keadaan kosong atau nilai nol dengan jelas
  And halaman tidak mengalami kesalahan
```

### AC-DASH-001.03: Menangani kegagalan pemuatan

```gherkin
Given permintaan data dasbor gagal
When Administrator membuka dasbor
Then sistem menampilkan pesan kegagalan
  And menyediakan tindakan untuk mencoba kembali
```

---

## Kriteria Umum (Lintas Fitur)

### AC-UMUM.01: Membatasi akses ke Administrator

```gherkin
Given pengguna belum terautentikasi sebagai Administrator
When pengguna mencoba memakai fungsi internal
Then sistem menolak akses
```

### AC-UMUM.02: Menampilkan data terakhir yang tersimpan

```gherkin
Given perubahan data berhasil disimpan
When daftar, rincian, dasbor, atau dokumen dibuka kembali
Then sistem menampilkan data terbaru
```

### AC-UMUM.03: Menangani operasi yang gagal

```gherkin
Given suatu operasi gagal
When sistem menampilkan hasil operasi
Then sistem menjelaskan tindakan perbaikan
  And mempertahankan data sebelumnya
  And tidak menampilkan pesan berhasil
```

### AC-UMUM.04: Memenuhi target waktu

```gherkin
Given permintaan pengelolaan data atau ekspor berjalan pada kondisi normal
When sistem memproses permintaan
Then waktu tanggapan memenuhi target persyaratan nonfungsional pada PRD
```

Target waktu tercantum pada [persyaratan nonfungsional PRD](../../requirements/PRD.md#4-non-functional-requirements).
