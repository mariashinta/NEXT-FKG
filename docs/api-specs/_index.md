# Spesifikasi API NEXT-FKG

**Version:** 1.0.0  
**Date:** 2026-11-22  
**Author:** Tim NEXT-FKG  
**Status:** Rancangan implementasi  
**Phase:** Pengembangan dan pengujian lokal  

**Base address** `APP_ORIGIN` untuk HTTP. Kontrak utama berupa antarmuka TypeScript antarmodul, Server Components untuk baca, dan Server Actions untuk mutasi. Handler HTTP melayani berkas dan operasi sistem. CRUD Program Studi, Semester, Dosen, Mahasiswa, dan Mata Kuliah sudah terhubung ke PostgreSQL melalui RLS dan Server Actions; operasi fitur lainnya masih scaffold. [Arsitektur §2.2](../technical-specs/02-system-architecture.md#22-alur-permintaan) · [Konvensi](01-conventions.md)

## 1. Status operasi

`OK` berarti terimplementasi dan diuji. `WIP` berarti implementasi berjalan. `SCAFFOLD` berarti implementasi server belum dimulai atau stub masih mengembalikan respons mock. CRUD Data Master dilacak per entitas agar status satu varian tidak menyatakan varian lain sudah siap.

### Identitas & Akses

| Operasi | Status |
| --- | --- |
| [`signIn`](02-authentication.md#21-signin) | `OK` |
| [`requireAdministrator`](02-authentication.md#22-requireadministrator) | `OK` |
| [`signOut`](02-authentication.md#23-signout) | `OK` |

### Data Master

| Operasi | Status |
| --- | --- |
| [`list` · Program Studi](03-master-data.md#program-studi-list-signature) | `OK` |
| [`list` · Semester](03-master-data.md#semester-list-signature) | `OK` |
| [`list` · Mahasiswa](03-master-data.md#mahasiswa-list-signature) | `OK` |
| [`list` · Dosen](03-master-data.md#lecturer-list-signature) | `OK` |
| [`listSummary` · Dosen](03-master-data.md#lecturer-summary-signature) | `OK` |
| [`list` · Mata Kuliah](03-master-data.md#course-list-signature) | `OK` |
| [`get` · Program Studi](03-master-data.md#program-studi-get-signature) | `OK` |
| [`get` · Semester](03-master-data.md#semester-get-signature) | `OK` |
| [`get` · Mahasiswa](03-master-data.md#mahasiswa-get-signature) | `OK` |
| [`get` · Dosen](03-master-data.md#lecturer-get-signature) | `OK` |
| [`get` · Mata Kuliah](03-master-data.md#course-get-signature) | `OK` |
| [`create` · Program Studi](03-master-data.md#program-studi-create-signature) | `OK` |
| [`create` · Semester](03-master-data.md#semester-create-signature) | `OK` |
| [`create` · Mahasiswa](03-master-data.md#mahasiswa-create-signature) | `OK` |
| [`create` · Dosen](03-master-data.md#lecturer-create-signature) | `OK` |
| [`create` · Mata Kuliah](03-master-data.md#course-create-signature) | `OK` |
| [`update` · Program Studi](03-master-data.md#program-studi-update-signature) | `OK` |
| [`update` · Semester](03-master-data.md#semester-update-signature) | `OK` |
| [`update` · Mahasiswa](03-master-data.md#mahasiswa-update-signature) | `OK` |
| [`update` · Dosen](03-master-data.md#lecturer-update-signature) | `OK` |
| [`update` · Mata Kuliah](03-master-data.md#course-update-signature) | `OK` |
| [`remove` · Program Studi](03-master-data.md#program-studi-remove-signature) | `OK` |
| [`remove` · Semester](03-master-data.md#semester-remove-signature) | `OK` |
| [`remove` · Mahasiswa](03-master-data.md#mahasiswa-remove-signature) | `OK` |
| [`remove` · Dosen](03-master-data.md#lecturer-remove-signature) | `OK` |
| [`remove` · Mata Kuliah](03-master-data.md#course-remove-signature) | `OK` |
| [`setSemesterActive`](03-master-data.md#semester-set-active-signature) | `OK` |
| [`activeSemesters`](03-master-data.md#semester-active-list-signature) | `OK` |
| [`classCreationOptions`](03-master-data.md#39-classcreationoptions) | `OK` |
| [`eligibleStudents`](03-master-data.md#310-eligiblestudents) | `OK` |
| [`eligibleLecturers`](03-master-data.md#lecturer-eligible-signature) | `OK` |
| [`dashboardCounts`](03-master-data.md#312-dashboardcounts) | `OK` |
| [`getImportTemplate`](03-master-data.md#313-getimporttemplate) | `OK` |
| [`importMasterRows` (Mahasiswa)](03-master-data.md#314-importmasterrows) | `OK` |
| [`importMasterRows` (Dosen)](03-master-data.md#314-importmasterrows) | `OK` |
| [`previewMasterRows`](03-master-data.md#315-previewmasterrows) | `OK` |

### Kelas

| Operasi | Status |
| --- | --- |
| [`createClass`](04-classes.md#42-createclass) | `OK` |
| [`updateClassInfo`](04-classes.md#43-updateclassinfo) | `OK` |
| [`listClasses`](04-classes.md#44-listclasses) | `OK` |
| [`getClassContext`](04-classes.md#45-getclasscontext) | `OK` |
| [`listActiveRoster`](04-classes.md#46-listactiveroster) | `OK` |
| [`lockRosterForGradeWrite`](04-classes.md#47-lockrosterforgradewrite) | `OK` |
| [`addStudents`](04-classes.md#48-addstudents) | `OK` |
| [`removeStudent`](04-classes.md#49-removestudent) | `OK` |
| [`setPjmk`](04-classes.md#410-setpjmk) | `OK` |
| [`addLecturers`](04-classes.md#411-addlecturers) | `OK` |
| [`removeAssignment`](04-classes.md#412-removeassignment) | `OK` |
| [`countClassesInActiveSemesters`](04-classes.md#413-countclassesinactivesemesters) | `OK` |
| [`listClassPickerOptions`](04-classes.md#414-listclasspickeroptions) | `OK` |

### Nilai

| Operasi | Status |
| --- | --- |
| [`getGradeSheet`](05-grades.md#51-getgradesheet) | `OK` |
| [`saveGradeEdits`](05-grades.md#52-savegradeedits) | `OK` |
| [`saveGradeStatus`](05-grades.md#53-savegradestatus) | `OK` |

### Kehadiran Dosen

| Operasi | Status |
| --- | --- |
| [`listAttendanceScans`](10-attendance.md#101-listattendancescans) | `OK` |
| [`uploadAttendanceScan`](10-attendance.md#102-uploadattendancescan) | `OK` |
| [`openAttendanceScanPreview`](10-attendance.md#103-openattendancescanpreview) | `OK` |
| [`getLecturerAttendance`](10-attendance.md#104-getlecturerattendance) | `OK` |
| [`saveLecturerAttendance`](10-attendance.md#105-savelecturerattendance) | `OK` |

### Dokumen Operasional

| Operasi | Status |
| --- | --- |
| [`getDocumentModel` (DHK, DHUN)](06-operational-documents.md#62-getdocumentmodel) | `OK` |
| [`renderDownload` (DHK, DHUN)](06-operational-documents.md#63-renderdownload) | `OK` |
| [`getDocumentModel` (Formulir Nilai Terisi)](06-operational-documents.md#62-getdocumentmodel) | `OK` |
| [`renderDownload` (Formulir Nilai Terisi)](06-operational-documents.md#63-renderdownload) | `OK` |

### Arsip

| Operasi | Status |
| --- | --- |
| [`upload`](07-archive.md#72-upload) | `OK` |
| [`remove`](07-archive.md#73-remove) | `OK` |
| [`getOperation`](07-archive.md#74-getoperation) | `OK` |
| [`listHistory`](07-archive.md#75-listhistory) | `OK` |
| [`openPreview`](07-archive.md#76-openpreview) | `OK` |
| [`listArchiveSummary`](07-archive.md#77-listarchivesummary) | `OK` |
| [`getCompleteness`](07-archive.md#78-getcompleteness) | `OK` |
| [`exportArchiveSummary`](07-archive.md#79-exportarchivesummary) | `OK` |
| [`getWorkspaceSummary`](07-archive.md#710-getworkspacesummary) | `OK` |
| [`getClassStatus`](07-archive.md#711-getclassstatus) | `OK` |

### Dasbor

| Operasi | Status |
| --- | --- |
| [`getOperationalSummary`](08-dashboard.md#81-getoperationalsummary) | `OK` |

### Operasi Sistem

| Operasi | Status |
| --- | --- |
| [`GET /health`](09-system.md#91-get-health) | `OK` |
| [`POST /admin/reset-state`](09-system.md#92-post-adminreset-state) | `OK` |

## 2. Berkas spesifikasi

| Berkas | Cakupan |
| --- | --- |
| [Konvensi](01-conventions.md) | Transport, tipe, error, paginasi dan akses |
| [Identitas & Akses](02-authentication.md) | Masuk, verifikasi sesi dan Keluar |
| [Data Master](03-master-data.md) | CRUD lima entitas, pilihan, agregat dan impor |
| [Kelas](04-classes.md) | Informasi kelas, roster, penugasan dan penguncian |
| [Nilai](05-grades.md) | Lembar nilai dan batch edit berversi |
| [Dokumen Operasional](06-operational-documents.md) | Pratinjau, Print dan unduhan |
| [Arsip](07-archive.md) | Riwayat, mutasi idempoten, rekonsiliasi, pratinjau dan rekap |
| [Dasbor](08-dashboard.md) | Agregat dari satu snapshot |
| [Operasi Sistem](09-system.md) | Health per dependensi dan reset stack uji |

## 3. Keputusan kontrak dan rujukan lama

Detail rancangan yang ditetapkan di paket ini meliputi path handler berkas, pemetaan kode ke status HTTP, bentuk DTO, filter dan urutan daftar, serta default paginasi 25 dan maksimum 100. Perubahan informasi kelas mencakup prodi, Mata Kuliah dan Tahun Angkatan. Pemindahan Semester belum tercakup oleh alur edit pada AC-KL-001.04. Aksi hapus penugasan di UI berlaku untuk Pengampu, sesuai AC-KL-003.03. [Konvensi](01-conventions.md) · [Kelas §4.3](04-classes.md#43-updateclassinfo) · [Kelas §4.12](04-classes.md#412-removeassignment)

| Perbedaan pada rancangan terdahulu | Kontrak untuk implementasi |
| --- | --- |
| Dokumen lama memuat contoh akses Supabase langsung dan impor dengan insert array | Gunakan port server, skema privat melalui Drizzle, dan satu transaksi untuk baris impor yang lolos validasi. [Konvensi §1.1](01-conventions.md#11-transport-dan-batas-kontrak) · [Impor §3.14](03-master-data.md#314-importmasterrows) |
| Input kelas lama memuat kapasitas dan catatan, serta mengharuskan tepat satu PJMK | DTO kelas mengikuti skema §6.4.1. Kapasitas default ada di Program Studi. PJMK bersifat opsional dengan batas satu. [Kelas §4.1–2](04-classes.md#41-dto) |
| Dokumen lama memakai upsert nilai angka per mahasiswa | Simpan edit angka atau huruf dalam satu batch dengan versi roster dan revisi per baris. [Nilai §5.2](05-grades.md#52-savegradeedits) |
| Templat cetak menyebut beberapa orientasi DHUN | Tetapkan A4 portrait untuk DHUN pada fase ini, sesuai rancangan teknis dokumen. [Teknis §13.2](../technical-specs/13-operational-documents.md#132-keputusan) |
| Alur Arsip lama menulis metadata setelah unggah langsung | Jurnal dicatat sebelum I/O ke bucket SeaweedFS privat. Riwayat dan waktu perubahan dipublikasikan setelah hasil objek terkonfirmasi. [Arsip §7.2–4](07-archive.md#72-upload) |

## 4. Dokumen pendamping

| Berkas | Peran |
| --- | --- |
| [Spesifikasi teknis](../technical-specs/_index.md) | Modul, model data, otorisasi, integrasi dan konfigurasi |
| [Cerita pengguna](../business/user-story.md) · [Indeks kriteria penerimaan](../business/acceptance-criteria.md) | Dasar perilaku dan skenario Gherkin |
| [Templat Impor](../templates/IMPORT_TEMPLATES_SPECIFICATION.md) · [Templat Cetak](../templates/PRINT_TEMPLATES_SPECIFICATION.md) | Format berkas |
| [Spesifikasi API terdahulu](../archive/architecture/API_SPECIFICATION.md) | Referensi historis rancangan data layer |
