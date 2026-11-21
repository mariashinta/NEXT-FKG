# Indeks Kriteria Penerimaan

Buka berkas sprint untuk membaca skenario Given/When/Then.

> Indeks ini dihasilkan oleh `scripts/build_ac_index.py`.

## Ringkasan Sprint

| Sprint | Fokus | Cerita Pengguna | Jumlah AC | Berkas |
| --- | --- | --- | --- | --- |
| 1 | Fondasi & Data Master | US-AUTH-001, US-MD-001, US-MD-002, US-MD-003, US-MD-004, US-MD-005, US-MD-006, US-MD-007 | 33 | [Skenario Sprint 1](acceptance-criteria-breakdown/acceptance-criteria-sprint-1.md) |
| 2 | Pengelolaan Kelas & Penugasan | US-KL-001, US-KL-002, US-KL-003, US-KL-004 | 17 | [Skenario Sprint 2](acceptance-criteria-breakdown/acceptance-criteria-sprint-2.md) |
| 3 | Dokumen Operasional & Nilai | US-OP-001, US-OP-002, US-OP-003, US-OP-004 | 18 | [Skenario Sprint 3](acceptance-criteria-breakdown/acceptance-criteria-sprint-3.md) |
| 4 | Pengarsipan & Pelacakan Berkas | US-AR-001, US-AR-002, US-AR-003, US-AR-004, US-AR-005 | 22 | [Skenario Sprint 4](acceptance-criteria-breakdown/acceptance-criteria-sprint-4.md) |
| 5 | Dasbor Operasional & Penguatan Lintas Fitur | US-DASH-001 | 7 | [Skenario Sprint 5](acceptance-criteria-breakdown/acceptance-criteria-sprint-5.md) |

---

## Sprint 1: Fondasi & Data Master

[Skenario Sprint 1](acceptance-criteria-breakdown/acceptance-criteria-sprint-1.md)

### US-AUTH-001: Akses Administrator (Administrator Akademik FKG)

- AC-AUTH-001.01: Masuk dengan kredensial yang benar
- AC-AUTH-001.02: Menolak kredensial yang salah
- AC-AUTH-001.03: Melindungi halaman internal
- AC-AUTH-001.04: Mengakhiri sesi Administrator

### US-MD-001: Pengelolaan Program Studi (Administrator Akademik FKG)

- AC-MD-001.01: Membuat program studi
- AC-MD-001.02: Memperbarui program studi
- AC-MD-001.03: Menolak data wajib yang tidak valid
- AC-MD-001.04: Mencegah penghapusan program studi yang digunakan

### US-MD-002: Pengelolaan Tahun Ajaran dan Semester (Administrator Akademik FKG)

- AC-MD-002.01: Membuat semester
- AC-MD-002.02: Mengaktifkan semester
- AC-MD-002.03: Mendukung lebih dari satu semester aktif
- AC-MD-002.04: Mencegah penghapusan semester yang memiliki kelas

### US-MD-003: Pengelolaan Mata Kuliah (Administrator Akademik FKG)

- AC-MD-003.01: Membuat mata kuliah (Tanpa SKS)
- AC-MD-003.02: Menolak kode atau relasi yang tidak valid
- AC-MD-003.03: Memperbarui mata kuliah
- AC-MD-003.04: Mencegah penghapusan mata kuliah yang digunakan

### US-MD-004: Pengelolaan Data Mahasiswa (Administrator Akademik FKG)

- AC-MD-004.01: Menambahkan mahasiswa
- AC-MD-004.02: Mencegah NIM ganda
- AC-MD-004.03: Memperbarui dan menghapus data mahasiswa (Aksi Ubah & Hapus)
- AC-MD-004.04: Mencegah penghapusan mahasiswa yang tercatat pada kelas

### US-MD-005: Impor Massal Mahasiswa (Administrator Akademik FKG)

- AC-MD-005.01: Mengunduh templat mahasiswa
- AC-MD-005.02: Mengimpor baris mahasiswa yang valid
- AC-MD-005.03: Melewati NIM duplikat
- AC-MD-005.04: Menolak berkas impor yang tidak valid
- AC-MD-005.05: Menyimpan baris valid dari impor campuran

### US-MD-006: Pengelolaan Data Dosen (Administrator Akademik FKG)

- AC-MD-006.01: Menambahkan data dosen (NIP, Nama, Departemen)
- AC-MD-006.02: Mencegah NIP ganda
- AC-MD-006.03: Memperbarui data dosen melalui pop-up (Aksi Ubah & Hapus)
- AC-MD-006.04: Mencegah penghapusan dosen yang ditugaskan

### US-MD-007: Impor Massal Dosen (Administrator Akademik FKG)

- AC-MD-007.01: Mengunduh templat dosen
- AC-MD-007.02: Mengimpor data dosen yang valid
- AC-MD-007.03: Melewati NIP duplikat
- AC-MD-007.04: Menolak berkas dosen yang tidak valid

## Sprint 2: Pengelolaan Kelas & Penugasan

[Skenario Sprint 2](acceptance-criteria-breakdown/acceptance-criteria-sprint-2.md)

### US-KL-001: Pembuatan Kelas (Administrator Akademik FKG)

- AC-KL-001.01: Membuat kelas dengan nama otomatis berdasarkan jenjang, prodi, dan angkatan
- AC-KL-001.02: Menolak kelas tanpa data wajib
- AC-KL-001.03: Menampilkan kelas yang baru dibuat
- AC-KL-001.04: Memperbarui nama kelas saat program studi atau angkatan berubah

### US-KL-002: Pendaftaran Peserta Kelas (Administrator Akademik FKG)

- AC-KL-002.01: Mendaftarkan mahasiswa dengan filter prodi dan tahun angkatan
- AC-KL-002.02: Mencegah peserta ganda
- AC-KL-002.03: Menghapus peserta dari kelas
- AC-KL-002.04: Menggunakan daftar peserta terbaru

### US-KL-003: Penugasan Dosen (Administrator Akademik FKG)

- AC-KL-003.01: Menetapkan satu PJMK dengan filter departemen
- AC-KL-003.02: Menetapkan dosen pengampu dengan filter departemen
- AC-KL-003.03: Menghapus dosen pengampu dari penugasan
- AC-KL-003.04: Dosen penguji ditiadakan (Pengampu = Penguji)
- AC-KL-003.05: Memperbarui dokumen setelah penugasan berubah

### US-KL-004: Ringkasan dan Pencarian Kelas (Administrator Akademik FKG)

- AC-KL-004.01: Menampilkan ringkasan kelas
- AC-KL-004.02: Menyaring daftar kelas
- AC-KL-004.03: Menampilkan nilai kosong dengan jelas
- AC-KL-004.04: Menampilkan hasil tanpa kelas

## Sprint 3: Dokumen Operasional & Nilai

[Skenario Sprint 3](acceptance-criteria-breakdown/acceptance-criteria-sprint-3.md)

### US-OP-001: Ekspor Daftar Hadir Kuliah (Administrator Akademik FKG)

- AC-OP-001.01: Menggunakan konteks kelas untuk dokumen DHK
- AC-OP-001.02: Mengunduh dokumen DHK
- AC-OP-001.03: Memuat 16 pertemuan dan ruang tanda tangan
- AC-OP-001.04: Memperbarui hasil ekspor
- AC-OP-001.05: Menangani kelas tanpa peserta

### US-OP-002: Ekspor Daftar Hadir Ujian dan Nilai (DHUN) (Administrator Akademik FKG)

- AC-OP-002.01: Menggunakan konteks kelas untuk dokumen DHUN
- AC-OP-002.02: Memuat kolom presensi ujian dan nilai mahasiswa
- AC-OP-002.03: Memperbarui daftar peserta pada hasil ekspor
- AC-OP-002.04: Menangani kelas tanpa peserta

### US-OP-003: Pencatatan dan Konversi Nilai (Administrator Akademik FKG)

- AC-OP-003.01: Memilih metode input nilai
- AC-OP-003.02: Mengonversi nilai angka pada ambang batas
- AC-OP-003.03: Mengonversi nilai angka tertinggi dan terendah
- AC-OP-003.04: Menolak nilai tidak valid
- AC-OP-003.05: Mempertahankan nilai yang tersimpan
- AC-OP-003.06: Menampilkan nilai untuk kelas yang sedang dibuka
- AC-OP-003.07: Menyimpan nilai huruf langsung tanpa nilai angka

### US-OP-004: Ekspor Formulir Nilai dari Tab Input Nilai (Administrator Akademik FKG)

- AC-OP-004.01: Mencetak atau mengunduh formulir dari tab Input Nilai
- AC-OP-004.02: Memperbarui formulir setelah nilai disimpan

## Sprint 4: Pengarsipan & Pelacakan Berkas

[Skenario Sprint 4](acceptance-criteria-breakdown/acceptance-criteria-sprint-4.md)

### US-AR-001: Pengarsipan Daftar Hadir Kuliah (DHK) (Administrator Akademik FKG)

- AC-AR-001.01: Menyimpan pindai Daftar Hadir Kuliah
- AC-AR-001.02: Menolak berkas dengan ukuran atau jenis yang salah
- AC-AR-001.03: Menangani kegagalan unggah
- AC-AR-001.04: Mengunggah DHK dari detail kelas

### US-AR-002: Pengarsipan Daftar Hadir Ujian dan Nilai (DHUN) (Administrator Akademik FKG)

- AC-AR-002.01: Menyimpan pindai DHUN
- AC-AR-002.02: Menolak berkas yang tidak sesuai
- AC-AR-002.03: Memisahkan dokumen DHK dan DHUN
- AC-AR-002.04: Mengunggah DHUN dari detail kelas

### US-AR-003: Pelacakan Status Arsip (Administrator Akademik FKG)

- AC-AR-003.01: Menampilkan status sebelum unggah (Menunggu)
- AC-AR-003.02: Menampilkan status setelah unggah (Sudah Unggah)
- AC-AR-003.03: Menampilkan identitas dan status arsip pada tabel
- AC-AR-003.04: Memperbarui tanggal perubahan arsip
- AC-AR-003.05: Menampilkan riwayat khusus kelas

### US-AR-004: Pengelolaan dan Edit Arsip Digital (Administrator Akademik FKG)

- AC-AR-004.01: Aksi pada setiap record riwayat
- AC-AR-004.02: Pratinjau dokumen arsip
- AC-AR-004.03: Menambahkan versi baru ke riwayat arsip
- AC-AR-004.04: Menghapus dokumen arsip

### US-AR-005: Rekapitulasi Kelengkapan Arsip (Administrator Akademik FKG)

- AC-AR-005.01: Menyaring rekapitulasi arsip
- AC-AR-005.02: Menampilkan rincian status arsip (Sudah Unggah & Menunggu)
- AC-AR-005.03: Memperbarui rekapitulasi setelah perubahan
- AC-AR-005.04: Mengekspor rekapitulasi arsip
- AC-AR-005.05: Menangani cakupan tanpa data

## Sprint 5: Dasbor Operasional & Penguatan Lintas Fitur

[Skenario Sprint 5](acceptance-criteria-breakdown/acceptance-criteria-sprint-5.md)

### US-DASH-001: Ringkasan Operasional (Administrator Akademik FKG)

- AC-DASH-001.01: Menampilkan ringkasan saat data tersedia
- AC-DASH-001.02: Menampilkan keadaan tanpa data
- AC-DASH-001.03: Menangani kegagalan pemuatan

### Kriteria Umum (Lintas Fitur)

- AC-UMUM.01: Membatasi akses ke Administrator
- AC-UMUM.02: Menampilkan data terakhir yang tersimpan
- AC-UMUM.03: Menangani operasi yang gagal
- AC-UMUM.04: Memenuhi target waktu
