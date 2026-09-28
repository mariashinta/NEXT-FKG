# Cerita Pengguna
**Sistem Manajemen Operasional Akademik Pascasarjana & Spesialis Kedokteran Gigi (NEXT)**

Dokumen pendamping [PRD](PRD.md). Setiap cerita memiliki kriteria penerimaan dengan ID yang sama pada [ACCEPTANCE_CRITERIA.md](ACCEPTANCE_CRITERIA.md). Rujukan menunjukkan persyaratan fungsional terkait; prasyarat menunjukkan cerita yang perlu tersedia lebih dahulu.

---

## US-AUTH-001: Akses Administrator

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** masuk ke sistem dengan akun yang terautentikasi,  
**Agar** hanya pengguna berwenang dapat mengelola data akademik dan arsip.

> Cerita fondasi untuk seluruh fitur internal. Rujukan: keamanan pada persyaratan nonfungsional dan matriks hak akses. Prasyarat: akun Administrator terdaftar.

## US-DASH-001: Ringkasan Operasional

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** melihat ringkasan operasional semester aktif,  
**Agar** saya cepat mengetahui kondisi kelas, mahasiswa, dan arsip.

> Rujukan: FR-KL-004, FR-AR-005, dan alur dasbor pada PRD. Prasyarat: data master, kelas, dan arsip tersedia.

## US-MD-001: Pengelolaan Program Studi

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** menambah, melihat, mengubah, dan menghapus data program studi,  
**Agar** identitas, jenjang, dan kapasitas program tercatat dengan benar.

> Rujukan: FR-MD-001. Prasyarat: tidak ada.

## US-MD-002: Pengelolaan Tahun Ajaran dan Semester

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** mengelola tahun ajaran dan semester serta mengaktifkan semester berjalan,  
**Agar** kelas terhubung dengan periode akademik yang benar.

> Cerita fondasi untuk pembuatan kelas. Rujukan: FR-MD-002, BR-003. Prasyarat: tidak ada.

## US-MD-003: Pengelolaan Mata Kuliah

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** mengelola mata kuliah beserta kode, nama, SKS, dan program studi,  
**Agar** mata kuliah yang benar dapat dipilih saat membuat kelas.

> Rujukan: FR-MD-003. Prasyarat: data program studi tersedia melalui US-MD-001.

## US-MD-004: Pengelolaan Data Mahasiswa

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** menambah, melihat, mengubah, dan menghapus data mahasiswa satu per satu,  
**Agar** informasi mahasiswa tetap lengkap dan dapat diperbaiki bila diperlukan.

> Rujukan: FR-MD-004, BR-001. Prasyarat: data program studi tersedia melalui US-MD-001.

## US-MD-005: Impor Massal Mahasiswa

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** mengunduh templat dan mengimpor data mahasiswa dari lembar kerja atau berkas CSV,  
**Agar** banyak data mahasiswa dapat dimasukkan tanpa mengulang pengisian satu per satu.

> Rujukan: FR-MD-005, BR-001. Prasyarat: struktur data mahasiswa ditetapkan pada US-MD-004.

## US-MD-006: Pengelolaan Data Dosen

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** menambah, melihat, mengubah, dan menghapus data dosen satu per satu,  
**Agar** informasi dosen yang dipakai untuk penugasan selalu benar.

> Rujukan: FR-MD-006, BR-002. Prasyarat: tidak ada.

## US-MD-007: Impor Massal Dosen

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** mengunduh templat dan mengimpor data dosen dari lembar kerja atau berkas CSV,  
**Agar** data pengajar dapat diperbarui sekaligus dengan validasi yang konsisten.

> Rujukan: FR-MD-007, BR-002. Prasyarat: struktur data dosen ditetapkan pada US-MD-006.

## US-KL-001: Pembuatan Kelas

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** membuat kelas dari mata kuliah pada semester aktif dan program studi terkait,  
**Agar** setiap kegiatan perkuliahan tercatat pada periode dan program yang benar.

> Cerita fondasi untuk plotting, penugasan, operasional, dan arsip kelas. Rujukan: FR-KL-001. Prasyarat: US-MD-001, US-MD-002, dan US-MD-003.

## US-KL-002: Pendaftaran Peserta Kelas

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** memilih dan mendaftarkan beberapa mahasiswa dari data master ke sebuah kelas,  
**Agar** daftar peserta kelas dapat disusun dengan cepat tanpa memasukkan ulang identitas.

> Rujukan: FR-KL-002. Prasyarat: US-KL-001 dan US-MD-004.

## US-KL-003: Penugasan Dosen

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** menetapkan dosen sebagai PJMK, pengampu, atau penguji pada kelas,  
**Agar** tanggung jawab setiap dosen untuk kelas tersebut tercatat dengan jelas.

> Rujukan: FR-KL-003, BR-004. Prasyarat: US-KL-001 dan US-MD-006.

## US-KL-004: Ringkasan dan Pencarian Kelas

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** melihat serta menyaring daftar kelas berdasarkan semester dan program studi,  
**Agar** kelas, PJMK, dan jumlah peserta mudah ditemukan.

> Rujukan: FR-KL-004. Prasyarat: US-KL-001; informasi peserta dan PJMK berasal dari US-KL-002 dan US-KL-003.

## US-OP-001: Ekspor Daftar Hadir Kuliah

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** mengekspor Daftar Hadir Kuliah dalam format siap cetak,  
**Agar** dosen dan mahasiswa dapat mengisi serta menandatangani presensi setiap pertemuan.

> Rujukan: FR-OP-001. Prasyarat: US-KL-001, US-KL-002, dan US-KL-003.

## US-OP-002: Ekspor Daftar Hadir Ujian

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** mengekspor Daftar Hadir Ujian untuk sebuah kelas,  
**Agar** presensi peserta ujian dapat dicatat pada dokumen fisik.

> Rujukan: FR-OP-002. Prasyarat: US-KL-001 dan US-KL-002.

## US-OP-003: Pencatatan dan Konversi Nilai

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** mencatat nilai angka mahasiswa dan melihat hasil konversi ke nilai huruf,  
**Agar** hasil evaluasi tersimpan secara digital dengan skala yang konsisten.

> Rujukan: FR-OP-003, BR-005. Prasyarat: US-KL-001 dan US-KL-002.

## US-OP-004: Ekspor Formulir Nilai

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** mengekspor Formulir Nilai kosong atau terisi dan menggabungkannya dengan Daftar Hadir Ujian bila diperlukan,  
**Agar** dokumen siap diperiksa dan ditandatangani oleh dosen terkait.

> Rujukan: FR-OP-004. Prasyarat: US-KL-001 dan US-KL-002; nilai terisi berasal dari US-OP-003, sedangkan penggabungan daftar hadir menggunakan US-OP-002.

## US-AR-001: Pengarsipan Daftar Hadir Kuliah

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** mengunggah hasil pindai Daftar Hadir Kuliah yang sudah ditandatangani,  
**Agar** bukti presensi perkuliahan tersimpan dan dapat ditelusuri secara digital.

> Rujukan: FR-AR-001, BR-006, BR-007. Prasyarat: US-KL-001.

## US-AR-002: Pengarsipan Daftar Hadir Ujian dan Nilai

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** mengunggah hasil pindai Daftar Hadir Ujian dan lembar Nilai yang sudah ditandatangani,  
**Agar** bukti evaluasi akhir semester tersimpan untuk setiap kelas.

> Rujukan: FR-AR-002, BR-006, BR-007. Prasyarat: US-KL-001.

## US-AR-003: Pelacakan Status Arsip

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** melihat status setiap jenis arsip pada setiap kelas,  
**Agar** dokumen yang belum diunggah, menunggu pemeriksaan, ditolak, atau diterima mudah diketahui.

> Rujukan: FR-AR-003. Prasyarat: US-AR-001 dan US-AR-002.

## US-AR-004: Pemeriksaan Arsip

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** melihat pratinjau, menerima, atau menolak hasil pindai dengan menyertakan catatan,  
**Agar** keabsahan dokumen tercatat dan kebutuhan pemindaian ulang dapat ditindaklanjuti.

> Rujukan: FR-AR-004. Prasyarat: arsip berhasil diunggah melalui US-AR-001 atau US-AR-002.

## US-AR-005: Rekapitulasi Kelengkapan Arsip

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** melihat dan mengekspor rekapitulasi kelengkapan arsip menurut semester dan program studi,  
**Agar** kekurangan dokumen dapat segera ditindaklanjuti dan hasilnya dilaporkan kepada Ketua Program Studi.

> Rujukan: FR-AR-005 dan matriks hak akses. Prasyarat: status arsip tercatat melalui US-AR-003 dan US-AR-004.

