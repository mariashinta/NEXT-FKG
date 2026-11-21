# Acceptance Criteria: Sprint 4

## User Stories in Scope

- **US-AR-001** Pengarsipan Daftar Hadir Kuliah (DHK): Administrator Akademik FKG
- **US-AR-002** Pengarsipan Daftar Hadir Ujian dan Nilai (DHUN): Administrator Akademik FKG
- **US-AR-003** Pelacakan Status Arsip: Administrator Akademik FKG
- **US-AR-004** Pengelolaan dan Edit Arsip Digital: Administrator Akademik FKG
- **US-AR-005** Rekapitulasi Kelengkapan Arsip: Administrator Akademik FKG

---

## US-AR-001: Pengarsipan Daftar Hadir Kuliah (DHK) (Administrator Akademik FKG)

### AC-AR-001.01: Menyimpan pindai Daftar Hadir Kuliah

```gherkin
Given Administrator memilih kelas dan dokumen DHK
When Administrator mengunggah berkas PDF/JPG/JPEG/PNG maksimal 5 MB
Then berkas tersimpan pada kelas
  And status menjadi Sudah Unggah
```

### AC-AR-001.02: Menolak berkas dengan ukuran atau jenis yang salah

```gherkin
Given berkas melebihi 5 MB atau jenisnya tidak diizinkan
When Administrator mengunggah berkas
Then sistem menolak berkas
  And menampilkan batas ukuran atau jenis berkas yang diterima
```

### AC-AR-001.03: Menangani kegagalan unggah

```gherkin
Given penyimpanan berkas gagal
When proses unggah berakhir
Then status tetap Menunggu
  And pesan kegagalan ditampilkan
```

> Note: Sumber menetapkan status tetap Menunggu. Kondisi awal belum menjelaskan apakah kelas sudah memiliki unggahan DHK sebelumnya.

### AC-AR-001.04: Mengunggah DHK dari detail kelas

```gherkin
Given Administrator membuka tab Arsip pada detail kelas
When Administrator memilih jenis dokumen DHK dan berkas yang valid
Then unggahan terhubung otomatis dengan kelas yang sedang dibuka
  And menu Arsip global tetap hanya menampilkan data
```

---

## US-AR-002: Pengarsipan Daftar Hadir Ujian dan Nilai (DHUN) (Administrator Akademik FKG)

### AC-AR-002.01: Menyimpan pindai DHUN

```gherkin
Given Administrator memilih kelas dan dokumen DHUN
When Administrator mengunggah berkas PDF/JPG/JPEG/PNG maksimal 5 MB
Then berkas tersimpan pada kelas
  And status menjadi Sudah Unggah
```

### AC-AR-002.02: Menolak berkas yang tidak sesuai

```gherkin
Given ukuran berkas melebihi 5 MB atau jenisnya tidak didukung
When Administrator mengunggah berkas
Then sistem menolak berkas
  And menampilkan batas yang berlaku
```

### AC-AR-002.03: Memisahkan dokumen DHK dan DHUN

```gherkin
Given dokumen yang diarsipkan hanya terdiri dari 2 jenis: DHK dan DHUN
When unggahan dilakukan
Then status unggah DHK dan DHUN dikelola secara independen pada setiap kelas
```

### AC-AR-002.04: Mengunggah DHUN dari detail kelas

```gherkin
Given Administrator membuka tab Arsip pada detail kelas
When Administrator memilih jenis dokumen DHUN dan berkas yang valid
Then unggahan terhubung otomatis dengan kelas yang sedang dibuka
  And unggahan masuk sebagai record riwayat baru
```

---

## US-AR-003: Pelacakan Status Arsip (Administrator Akademik FKG)

### AC-AR-003.01: Menampilkan status sebelum unggah (Menunggu)

```gherkin
Given belum ada berkas diunggah untuk DHK atau DHUN
When Administrator melihat status arsip
Then status dokumen adalah Menunggu
```

### AC-AR-003.02: Menampilkan status setelah unggah (Sudah Unggah)

```gherkin
Given berkas DHK atau DHUN berhasil diunggah
When Administrator melihat status arsip
Then status dokumen berubah menjadi Sudah Unggah (status dokumen hanya 2: Sudah Unggah dan Menunggu)
```

### AC-AR-003.03: Menampilkan identitas dan status arsip pada tabel

```gherkin
Given Administrator membuka menu Arsip
When tabel arsip ditampilkan
Then tabel memuat
  - Semester
  - Kelas
  - Mata Kuliah
  - Program Studi
  - DHK
  - DHUN
  - Kelengkapan
  - Pembaruan Terakhir
  - Riwayat
  And tautan Lihat riwayat membuka daftar unggahan untuk kelas pada baris tersebut
  And menu ini tidak menyediakan aksi unggah, edit, atau hapus
```

### AC-AR-003.04: Memperbarui tanggal perubahan arsip

```gherkin
Given dokumen pada suatu kelas diunggah, diunggah ulang, atau dihapus
When aksi berhasil
Then kolom Pembaruan Terakhir untuk kelas tersebut menampilkan tanggal perubahan terbaru
```

### AC-AR-003.05: Menampilkan riwayat khusus kelas

```gherkin
Given Administrator membuka tab Arsip Digital pada detail kelas tertentu
When riwayat ditampilkan
Then hanya record milik kelas tersebut yang muncul, dengan unggahan terbaru di urutan pertama
  And beberapa record DHK dan beberapa record DHUN dapat tampil untuk kelas yang sama
```

---

## US-AR-004: Pengelolaan dan Edit Arsip Digital (Administrator Akademik FKG)

### AC-AR-004.01: Aksi pada setiap record riwayat

```gherkin
Given riwayat arsip kelas ditampilkan
When Administrator melihat sebuah record
Then tersedia aksi Pratinjau dan Hapus untuk record tersebut di detail kelas
  And menu Arsip global hanya menyediakan tampilan data dan tautan menuju riwayat
```

### AC-AR-004.02: Pratinjau dokumen arsip

```gherkin
Given berkas arsip telah diunggah
When Administrator memilih tombol Pratinjau pada record riwayat
Then sistem menampilkan pratinjau dokumen (PDF/gambar) secara jelas
```

### AC-AR-004.03: Menambahkan versi baru ke riwayat arsip

```gherkin
Given Administrator membuka tab Arsip pada detail kelas dan memilih Unggah dokumen untuk jenis arsip yang sama
When berkas baru diunggah
Then berkas baru disimpan sebagai record riwayat baru
  And berkas lama tetap tercatat dan dapat ditelusuri
```

### AC-AR-004.04: Menghapus dokumen arsip

```gherkin
Given dokumen arsip telah terunggah
When Administrator memilih tombol Hapus pada record dan mengonfirmasi penghapusan
Then hanya record dan berkas yang dipilih dihapus dari penyimpanan
  And status menjadi Menunggu hanya jika tidak ada record lain untuk jenis dokumen tersebut
```

---

## US-AR-005: Rekapitulasi Kelengkapan Arsip (Administrator Akademik FKG)

### AC-AR-005.01: Menyaring rekapitulasi arsip

```gherkin
Given data tersedia untuk beberapa semester atau program studi
When Administrator memilih penyaring semester atau program studi
Then statistik hanya mencakup kelas dan 2 jenis arsip (DHK dan DHUN) yang sesuai
```

### AC-AR-005.02: Menampilkan rincian status arsip (Sudah Unggah & Menunggu)

```gherkin
Given ada data arsip pada cakupan yang dipilih
When dasbor kelengkapan dimuat
Then sistem menampilkan jumlah kelengkapan per kelas (skala X dari 2 dokumen)
  And menampilkan rincian kelas serta status DHK dan DHUN
```

### AC-AR-005.03: Memperbarui rekapitulasi setelah perubahan

```gherkin
Given status arsip berubah (unggah baru, edit, atau hapus)
When dasbor atau rekapitulasi dimuat ulang
Then ringkasan mencerminkan status terakhir yang tersimpan
```

> Note: Sumber mencantumkan edit sebagai pemicu pembaruan. AC-AR-004.03 mendefinisikan unggah ulang sebagai penambahan versi ke riwayat.

### AC-AR-005.04: Mengekspor rekapitulasi arsip

```gherkin
Given Administrator meminta ekspor rekapitulasi
When proses ekspor selesai
Then berkas memuat
  - semester
  - program studi
  - kelas
  - status DHK
  - status DHUN
  - persentase kelengkapan
```

### AC-AR-005.05: Menangani cakupan tanpa data

```gherkin
Given tidak ada data untuk penyaring yang dipilih
When dasbor atau ekspor diminta
Then sistem menampilkan keadaan kosong atau menghasilkan rekapitulasi kosong yang valid
```
