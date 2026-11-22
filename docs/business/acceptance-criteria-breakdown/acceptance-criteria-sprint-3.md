# Acceptance Criteria: Sprint 3

## User Stories in Scope

- **US-OP-001** Ekspor Daftar Hadir Kuliah: Administrator Akademik FKG
- **US-OP-002** Ekspor Daftar Hadir Ujian dan Nilai (DHUN): Administrator Akademik FKG
- **US-OP-003** Pencatatan dan Konversi Nilai: Administrator Akademik FKG
- **US-OP-004** Ekspor Formulir Nilai dari Tab Input Nilai: Administrator Akademik FKG

---

## US-OP-001: Ekspor Daftar Hadir Kuliah (Administrator Akademik FKG)

### AC-OP-001.01: Menggunakan konteks kelas untuk dokumen DHK

```gherkin
Given Administrator berada pada halaman Daftar Hadir Kuliah
When Administrator membuka tab DHK pada rincian kelas
Then pratinjau langsung tampil dengan kelas, mata kuliah, dan semester dari detail kelas
  And halaman tidak menampilkan filter kelas, mata kuliah, atau semester
  And pilihan format, tombol Print, dan Unduh Dokumen sejajar di header pratinjau
```

### AC-OP-001.02: Mengunduh dokumen DHK

```gherkin
Given kelas yang sedang dibuka memiliki peserta dan Administrator memilih format dokumen
When Administrator menekan tombol Print atau Unduh Dokumen pada header pratinjau
Then tombol Print membuka dialog cetak dan tombol Unduh Dokumen menghasilkan berkas sesuai format pilihan
  And halaman tidak menampilkan Ringkasan Berkas Ekspor atau pilihan ukuran kertas
```

### AC-OP-001.03: Memuat 16 pertemuan dan ruang tanda tangan

```gherkin
Given berkas Daftar Hadir Kuliah berhasil dibuat
When Administrator membuka dan memeriksa berkas
Then berkas memuat
  - identitas kelas
  - daftar peserta
  - pertemuan 1 sampai 16
  - rekapitulasi kehadiran
  - ruang tanda tangan Dosen PJMK
```

### AC-OP-001.04: Memperbarui hasil ekspor

```gherkin
Given data kelas atau peserta berubah dan tersimpan
When Administrator mengekspor ulang daftar hadir
Then berkas menggunakan data terbaru
```

### AC-OP-001.05: Menangani kelas tanpa peserta

```gherkin
Given kelas belum memiliki peserta
When Administrator meminta ekspor daftar hadir
Then sistem memberi tahu bahwa daftar peserta kosong
  And tidak menghasilkan dokumen presensi yang menyesatkan
```

---

## US-OP-002: Ekspor Daftar Hadir Ujian dan Nilai (DHUN) (Administrator Akademik FKG)

### AC-OP-002.01: Menggunakan konteks kelas untuk dokumen DHUN

```gherkin
Given Administrator berada pada halaman Daftar Hadir Ujian dan Nilai
When Administrator membuka tab DHUN pada rincian kelas
Then pratinjau langsung tampil dengan kelas, mata kuliah, dan semester dari detail kelas
  And halaman tidak menampilkan filter kelas, mata kuliah, atau semester
  And pilihan jenis ujian, format, tombol Print, dan Unduh Dokumen tampil pada header pratinjau
  And Print membuka dialog cetak dan Unduh Dokumen memakai format terpilih
  And halaman tidak menampilkan Ringkasan Berkas Ekspor atau pilihan ukuran kertas
```

### AC-OP-002.02: Memuat kolom presensi ujian dan nilai mahasiswa

```gherkin
Given berkas DHUN berhasil dibuat
When Administrator memeriksa berkas
Then berkas memuat
  - identitas kelas
  - daftar mahasiswa
  - kolom tanda tangan ujian
  - nilai angka (atau — bila tidak tersedia)
  - nilai huruf
  - berita acara ujian
  - tanda tangan Dosen PJMK dan Dosen Pengampu
```

### AC-OP-002.03: Memperbarui daftar peserta pada hasil ekspor

```gherkin
Given daftar peserta berubah dan perubahan tersimpan
When Administrator mengekspor ulang DHUN
Then dokumen mengikuti daftar peserta dan nilai terbaru
```

### AC-OP-002.04: Menangani kelas tanpa peserta

```gherkin
Given kelas belum memiliki peserta
When Administrator meminta ekspor DHUN
Then sistem memberi tahu bahwa daftar peserta kosong
```

---

## US-OP-003: Pencatatan dan Konversi Nilai (Administrator Akademik FKG)

### AC-OP-003.01: Memilih metode input nilai

```gherkin
Given Administrator membuka tab Input Nilai pada kelas
When Administrator memilih metode Nilai angka atau Nilai huruf
Then tabel menampilkan input yang sesuai untuk metode terpilih
  And input angka menampilkan konversi huruf otomatis sesuai BR-005
  And input huruf menyediakan pilihan
  - A
  - B+
  - B
  - C+
  - C
  - D
  - E
  And perubahan disimpan melalui satu tombol Simpan nilai di bawah tabel, sejajar di kanan dengan ringkasan jumlah mahasiswa dan validasi nilai
```

### AC-OP-003.02: Mengonversi nilai angka pada ambang batas

```gherkin
Given metode input Nilai angka dan nilai tepat 85, 75, 65, 55, 45, atau 35
When sistem melakukan konversi
Then nilai huruf berturut-turut adalah A, B+, B, C+, C, dan D
```

### AC-OP-003.03: Mengonversi nilai angka tertinggi dan terendah

```gherkin
Given metode input Nilai angka dan nilai 100 atau 0
When sistem melakukan konversi
Then nilai 100 menjadi A
  And nilai 0 menjadi E
```

### AC-OP-003.04: Menolak nilai tidak valid

```gherkin
Given metode Nilai angka dengan nilai kurang dari 0, lebih dari 100, atau bukan angka, atau metode Nilai huruf dengan pilihan selain A/B+/B/C+/C/D/E
When Administrator menyimpan perubahan
Then sistem menolak nilai
  And menandai baris yang perlu diperbaiki
```

### AC-OP-003.05: Mempertahankan nilai yang tersimpan

```gherkin
Given nilai angka atau huruf telah disimpan
When Administrator membuka kembali kelas
Then nilai tampil untuk mahasiswa yang benar bersama metode inputnya
```

### AC-OP-003.06: Menampilkan nilai untuk kelas yang sedang dibuka

```gherkin
Given Administrator membuka rincian kelas yang memiliki data nilai
When Administrator membuka tab Input Nilai
Then konteks kelas menampilkan nama kelas, mata kuliah, dan semester dari rincian yang dibuka
  And tidak ada kontrol filter kelas, semester, atau mata kuliah
  And daftar hanya menampilkan mahasiswa pada kelas tersebut
  And sistem menampilkan keadaan kosong yang jelas bila kelas belum memiliki mahasiswa atau nilai
```

> Note: Sumber menyebut kelas yang memiliki data nilai pada kondisi awal dan juga meminta keadaan kosong bila kelas belum memiliki mahasiswa atau nilai.

### AC-OP-003.07: Menyimpan nilai huruf langsung tanpa nilai angka

```gherkin
Given Administrator memilih metode Nilai huruf dan memilih A, B+, B, C+, C, D, atau E pada baris mahasiswa
When Administrator menyimpan perubahan
Then nilai huruf tersimpan tanpa membuat nilai angka
  And kolom nilai angka pada pratinjau dan ekspor menampilkan — untuk baris tersebut
  And nilai pada baris lain yang tidak diubah tetap tersimpan seperti semula
```

---

## US-OP-004: Ekspor Formulir Nilai dari Tab Input Nilai (Administrator Akademik FKG)

### AC-OP-004.01: Mencetak atau mengunduh formulir dari tab Input Nilai

```gherkin
Given nilai mahasiswa telah tersimpan serta data Master Kelas, Mata Kuliah, dan Semester tersedia
When Administrator membuka tab Input Nilai pada kelas tersebut, memilih format PDF atau Excel (.xlsx), lalu menekan Print atau Unduh Dokumen
Then pratinjau Formulir Nilai Terisi langsung tampil dengan kelas, mata kuliah, dan semester dari detail kelas tanpa filter tambahan
  And tombol Print dan Unduh Dokumen tampil sejajar di bagian atas pratinjau
  And dokumen menampilkan identitas kelas, daftar mahasiswa, serta nilai angka dan nilai huruf terbaru yang tersimpan
  And nilai angka ditampilkan sebagai — untuk nilai yang dimasukkan langsung sebagai huruf
  And tidak ada menu atau halaman Formulir Nilai terpisah, pilihan ukuran kertas, formulir kosong, atau dokumen gabungan
```

### AC-OP-004.02: Memperbarui formulir setelah nilai disimpan

```gherkin
Given nilai mahasiswa telah diperbarui dan disimpan
When Administrator membuka pratinjau atau mengunduh Formulir Nilai dari tab Input Nilai
Then pratinjau dan dokumen menampilkan nilai terbaru secara konsisten
```
