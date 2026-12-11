# Pembagian Sprint

Urutan dan fokus sprint mengikuti lima milestone awal proyek, dilanjutkan sprint penyelarasan tampilan. Lihat [cerita pengguna](user-story.md) dan [indeks AC](acceptance-criteria.md).

## Sprint 1: Fondasi & Data Master

Sistem autentikasi admin Supabase siap dan seluruh entitas master data (Prodi, Semester, Matkul, Mahasiswa, Dosen) dapat dikelola manual maupun via impor massal XLSX/CSV.

1. US-AUTH-001: Akses Administrator (Administrator Akademik FKG)
2. US-MD-001: Pengelolaan Program Studi (Administrator Akademik FKG)
3. US-MD-002: Pengelolaan Tahun Ajaran dan Semester (Administrator Akademik FKG)
4. US-MD-003: Pengelolaan Mata Kuliah (Administrator Akademik FKG)
5. US-MD-004: Pengelolaan Data Mahasiswa (Administrator Akademik FKG)
6. US-MD-005: Impor Massal Mahasiswa (Administrator Akademik FKG)
7. US-MD-006: Pengelolaan Data Dosen (Administrator Akademik FKG)
8. US-MD-007: Impor Massal Dosen (Administrator Akademik FKG)

## Sprint 2: Pengelolaan Kelas & Penugasan

Pembuatan kelas perkuliahan dengan Tahun Angkatan, penambahan peserta dengan filter prodi & angkatan, penugasan dosen pengampu dengan filter departemen (penguji ditiadakan), serta filter dan dasbor kelas.

1. US-KL-001: Pembuatan Kelas (Administrator Akademik FKG)
2. US-KL-002: Pendaftaran Peserta Kelas (Administrator Akademik FKG)
3. US-KL-003: Penugasan Dosen (Administrator Akademik FKG)
4. US-KL-004: Ringkasan dan Pencarian Kelas (Administrator Akademik FKG)

## Sprint 3: Dokumen Operasional & Nilai

Generator DHK dan DHUN serta input/ekspor nilai menggunakan kelas, mata kuliah, dan semester dari detail kelas tanpa filter data di layar. Format ekspor dan jenis ujian tetap dapat dipilih.

1. US-OP-001: Ekspor Daftar Hadir Kuliah (Administrator Akademik FKG)
2. US-OP-002: Ekspor Daftar Hadir Ujian dan Nilai (DHUN) (Administrator Akademik FKG)
3. US-OP-003: Pencatatan dan Konversi Nilai (Administrator Akademik FKG)
4. US-OP-004: Ekspor Formulir Nilai dari Tab Input Nilai (Administrator Akademik FKG)

## Sprint 4: Pengarsipan & Pelacakan Berkas

Pengelolaan riwayat unggahan DHK dan DHUN per kelas, status ringkasan (Menunggu dan Sudah Unggah), pratinjau/hapus per record, serta satu menu Arsip hanya-lihat di grup Workspace.

1. US-AR-001: Pengarsipan Daftar Hadir Kuliah (DHK) (Administrator Akademik FKG)
2. US-AR-002: Pengarsipan Daftar Hadir Ujian dan Nilai (DHUN) (Administrator Akademik FKG)
3. US-AR-003: Pelacakan Status Arsip (Administrator Akademik FKG)
4. US-AR-004: Pengelolaan dan Edit Arsip Digital (Administrator Akademik FKG)
5. US-AR-005: Rekapitulasi Kelengkapan Arsip (Administrator Akademik FKG)

## Sprint 5: Dasbor Operasional & Penguatan Lintas Fitur

Tampilan dasbor utama eksekutif (ringkasan prodi, kelas aktif, mahasiswa aktif, progres arsip), serta pemenuhan kriteria nonfungsional umum (keamanan, konsistensi data, error handling, performa).

1. US-DASH-001: Ringkasan Operasional (Administrator Akademik FKG)

Sprint ini juga memuat empat kriteria umum lintas fitur.

## Sprint 6 — Penyelarasan Tampilan dengan `dist`

Gunakan prototipe `dist` untuk menyelaraskan navigasi dan seluruh halaman produksi yang memiliki padanan. Mulai dari Login dan Dashboard, lalu terapkan pola yang sama pada Data Master, Manajemen Kelas, Dokumen Operasional, Nilai, dan Arsip. Verifikasi tampilan dan perilaku lintas layar. [Workcard Sprint 6](../task-breakdown/sprint-6.md)
