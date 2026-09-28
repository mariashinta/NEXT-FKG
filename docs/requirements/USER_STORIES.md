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
**Saya ingin** mengelola tahun ajaran dan semester serta dapat mengaktifkan lebih dari satu semester berjalan secara bersamaan,  
**Agar** kelas terhubung dengan periode akademik yang sesuai tanpa batasan tunggal.

> Cerita fondasi untuk pembuatan kelas. Rujukan: FR-MD-002, BR-003. Prasyarat: tidak ada.

## US-MD-003: Pengelolaan Mata Kuliah

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** mengelola mata kuliah beserta kode, nama, dan program studi (tanpa atribut SKS),  
**Agar** mata kuliah yang benar dapat dipilih saat membuat kelas.

> Rujukan: FR-MD-003. Prasyarat: data program studi tersedia melalui US-MD-001.

## US-MD-004: Pengelolaan Data Mahasiswa

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** melihat, mengubah, dan menghapus data mahasiswa satu per satu dengan tombol aksi khusus Ubah dan Hapus,  
**Agar** informasi mahasiswa tetap lengkap dan dapat diperbaiki bila diperlukan.

> Rujukan: FR-MD-004, BR-001. Prasyarat: data program studi tersedia melalui US-MD-001.

## US-MD-005: Impor Massal Mahasiswa

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** mengunduh templat dan mengimpor data mahasiswa dari lembar kerja atau berkas CSV,  
**Agar** banyak data mahasiswa dapat dimasukkan tanpa mengulang pengisian satu per satu.

> Rujukan: FR-MD-005, BR-001. Prasyarat: struktur data mahasiswa ditetapkan pada US-MD-004.

## US-MD-006: Pengelolaan Data Dosen

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** mengelola data dosen dengan atribut NIP, Nama, dan Departemen, serta melakukan pengubahan (NIP, Nama, Departemen, Status Aktif/Tidak Aktif) dan penghapusan data,  
**Agar** informasi dosen yang dipakai untuk penugasan selalu ringkas, akurat, dan mutakhir.

> Rujukan: FR-MD-006, BR-002. Prasyarat: tidak ada.

## US-MD-007: Impor Massal Dosen

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** mengunduh templat dan mengimpor data dosen (NIP, Nama, Departemen) dari lembar kerja atau berkas CSV,  
**Agar** data pengajar dapat diperbarui sekaligus dengan format kolom yang ringkas dan konsisten.

> Rujukan: FR-MD-007, BR-002. Prasyarat: struktur data dosen ditetapkan pada US-MD-006.

## US-KL-001: Pembuatan Kelas

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** membuat kelas dengan memilih tahun angkatan rombel dan program studi pada semester aktif,<br>
**Agar** setiap kegiatan perkuliahan tercatat pada periode, angkatan, dan program yang benar.

Nama kelas dan angkatan ditampilkan dengan format **jenjang - kode program studi - tahun angkatan**, misalnya `S2 - MIKG - 2026`. Nama ini dibuat otomatis dari data program studi dan tahun angkatan.

> Cerita fondasi untuk plotting, penugasan, operasional, dan arsip kelas. Rujukan: FR-KL-001. Prasyarat: US-MD-001, US-MD-002, dan US-MD-003.

## US-KL-002: Pendaftaran Peserta Kelas

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** memilih dan mendaftarkan beberapa mahasiswa dari data master ke sebuah kelas menggunakan filter program studi dan tahun angkatan,  
**Agar** daftar peserta kelas dapat disusun dengan cepat dan tepat sasaran.

> Rujukan: FR-KL-002. Prasyarat: US-KL-001 dan US-MD-004.

## US-KL-003: Penugasan Dosen

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** menetapkan Dosen PJMK dan seluruh Dosen Pengampu dengan filter departemen serta menghapus penugasan jika diperlukan (dosen penguji ditiadakan karena pengampu = penguji),  
**Agar** tim pengajar kelas tertata dengan jelas dan transparan.

> Rujukan: FR-KL-003, BR-004. Prasyarat: US-KL-001 dan US-MD-006.

## US-KL-004: Ringkasan dan Pencarian Kelas

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** melihat serta menyaring daftar kelas berdasarkan semester dan program studi,  
**Agar** kelas, PJMK, dan jumlah peserta mudah ditemukan.

> Rujukan: FR-KL-004. Prasyarat: US-KL-001; informasi peserta dan PJMK berasal dari US-KL-002 dan US-KL-003.

## US-OP-001: Ekspor Daftar Hadir Kuliah

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** memilih nama kelas dari Manajemen Kelas (termasuk angkatan pada nama kelas), mata kuliah, semester, dan format PDF atau Excel (.xlsx), memeriksa pratinjau, lalu mengunduh Daftar Hadir Kuliah (16 pertemuan) melalui satu tombol,<br>
**Agar** dokumen presensi perkuliahan dapat langsung dicetak atau diolah dalam format standar admin.

> Rujukan: FR-OP-001. Prasyarat: US-KL-001, US-KL-002, dan US-KL-003.

## US-OP-002: Ekspor Daftar Hadir Ujian dan Nilai (DHUN)

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** memilih kelas dan angkatan dari Master Kelas (angkatan sudah tercantum pada nama kelas), mata kuliah, semester, dan format PDF atau Excel (.xlsx), memeriksa pratinjau, lalu mengunduh DHUN melalui satu tombol,  
**Agar** presensi ujian dan evaluasi nilai mahasiswa tersaji terpadu dalam satu dokumen resmi.

> Rujukan: FR-OP-002. Prasyarat: US-KL-001 dan US-KL-002.

## US-OP-003: Pencatatan dan Konversi Nilai

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** memfilter daftar nilai berdasarkan Kelas & Angkatan, Semester, dan Mata Kuliah, lalu mencatat nilai angka mahasiswa dan melihat hasil konversi ke nilai huruf,  
**Agar** hasil evaluasi tersimpan secara digital dengan skala yang konsisten.

> Rujukan: FR-OP-003, BR-005. Kelas & Angkatan berasal dari Master Kelas dengan angkatan tercantum pada nama kelas; Semester dan Mata Kuliah berasal dari data master masing-masing. Prasyarat: US-KL-001 dan US-KL-002.

## US-OP-004: Ekspor Formulir Nilai Terisi

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** memilih Kelas & Angkatan dari Master Kelas, Mata Kuliah, Semester, dan format PDF atau Excel (.xlsx), melihat pratinjau yang sesuai, lalu mengunduh Formulir Nilai Terisi melalui satu tombol tanpa opsi ukuran kertas, formulir kosong, atau dokumen gabungan,  
**Agar** dokumen rekapitulasi nilai siap diperiksa dan ditandatangani oleh dosen.

> Rujukan: FR-OP-004. Angkatan sudah tercantum pada nama kelas di Master Kelas. Prasyarat: US-KL-001 dan US-KL-002; nilai terisi berasal dari US-OP-003.

## US-AR-001: Pengarsipan Daftar Hadir Kuliah (DHK)

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** memilih semester, kelas, mata kuliah, dan jenis arsip pada popup Unggah Dokumen sebelum mengunggah hasil pindai Daftar Hadir Kuliah (DHK) yang sudah ditandatangani,<br>
**Agar** bukti presensi perkuliahan tersimpan dan dapat ditelusuri secara digital.

> Rujukan: FR-AR-001, BR-006, BR-007. Prasyarat: US-KL-001.

## US-AR-002: Pengarsipan Daftar Hadir Ujian dan Nilai (DHUN)

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** memilih semester, kelas, mata kuliah, dan jenis arsip pada popup Unggah Dokumen sebelum mengunggah hasil pindai Daftar Hadir Ujian dan Nilai (DHUN) yang sudah ditandatangani,<br>
**Agar** bukti evaluasi akhir semester tersimpan untuk setiap kelas.

> Rujukan: FR-AR-002, BR-006, BR-007. Prasyarat: US-KL-001.

## US-AR-003: Pelacakan Status Arsip

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** melihat status 2 dokumen arsip (DHK dan DHUN) dengan 2 status utama (Sudah Unggah dan Menunggu),  
**Agar** pemenuhan dokumen operasional kelas dapat dipantau secara langsung dan sederhana.

> Rujukan: FR-AR-003. Prasyarat: US-AR-001 dan US-AR-002.

## US-AR-004: Pengelolaan dan Edit Arsip Digital

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** melakukan aksi Edit melalui pop-up untuk melihat pratinjau dokumen, mengunggah ulang dokumen baru, atau menghapus dokumen arsip,  
**Agar** berkas arsip dapat diperbarui atau dibatalkan dengan fleksibel.

> Rujukan: FR-AR-004. Prasyarat: arsip berhasil diunggah melalui US-AR-001 atau US-AR-002.

## US-AR-005: Rekapitulasi Kelengkapan Arsip

**Sebagai** Administrator Akademik FKG,  
**Saya ingin** melihat dan mengekspor rekapitulasi kelengkapan 2 dokumen arsip (DHK dan DHUN) menurut semester dan program studi,  
**Agar** kekurangan dokumen dapat segera ditindaklanjuti dan dilaporkan kepada pimpinan fakultas/prodi.

> Rujukan: FR-AR-005 dan matriks hak akses. Prasyarat: status arsip tercatat melalui US-AR-003 dan US-AR-004.

