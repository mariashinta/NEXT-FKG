# 05. Definisi Modul

## 5.1 Konvensi antarmuka

Operasi di bawah adalah kontrak server internal. Halaman, action, dan handler menerjemahkan hasil ke UI atau HTTP. Operasi domain menerima konteks Administrator dari Identitas & Akses. Fungsi gabungan meneruskan konteks transaksi baca atau tulis. Operasi yang menulis memiliki titik commit yang terdokumentasi. Kode yang umum adalah `VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, dan `DEPENDENCY_UNAVAILABLE`. Kesalahan validasi membawa masalah per kolom atau per baris. UI mempertahankan perubahan pengguna yang belum berhasil disimpan dan mengambil ulang data tersimpan setelah berhasil.

Koneksi modul di satu proses adalah panggilan antarmuka langsung. Query PostgreSQL menggunakan Drizzle dengan skema nyata di tes integrasi. Supabase Auth dan SeaweedFS adalah layanan jaringan milik stack lokal. Port untuk kedua layanan memakai adapter nyata dan adapter uji yang dapat mengembalikan hasil gagal atau tertunda.

## 5.2 Identitas & Akses

Pemilik profil Administrator, validasi sesi, dan pengelolaan cookie.

| Operasi | Kontrak |
| --- | --- |
| `signIn(credentials)` | Verifikasi kredensial melalui port Auth. Cocokkan pengguna dengan profil Administrator. Tulis sesi dan arahkan ke dasbor setelah sukses. Kredensial salah menghasilkan satu pesan umum. |
| `requireAdministrator()` | Verifikasi sesi dan profil server. Kembalikan identitas yang dapat dipakai di transaksi. Sesi hilang atau berakhir memberi `UNAUTHENTICATED`. Akun valid tanpa izin memberi `FORBIDDEN`. |
| `signOut()` | Akhiri sesi aktif melalui Supabase dan hapus cookie sesi lokal. |

Port Auth menyembunyikan kontrak vendor dan kegagalan jaringan. Modul menangani seleksi profil, refresh cookie, dan keputusan akses di satu tempat. Lihat [Autentikasi dan Otorisasi](09-authentication-and-authorization.md). Rujukan US-AUTH-001, AC-AUTH-001.01–04, AC-UMUM.01.

## 5.3 Data Master

Pemilik `program_studi`, `tahun_ajaran`, `mata_kuliah`, `mahasiswa`, dan `dosen`. Operasi `list` dan `get` per entitas mengembalikan DTO bertipe. Daftar memakai filter tervalidasi, paginasi, urutan stabil, dan total sesuai cakupan. Operasi `create`, `update`, dan `remove` memeriksa validitas relasi dan duplikasi. `setSemesterActive(id, active)` mengubah satu semester. Beberapa semester dapat aktif bersamaan.

`activeSemesters()`, `classCreationOptions(filters)`, `eligibleStudents(filters)`, `eligibleLecturers(filters)`, dan `dashboardCounts()` menyediakan pilihan dan agregat kepada modul lain. Semantik kelayakan penambahan mengikuti [Kelas](#54-kelas). Penghapusan entitas yang masih dirujuk menghasilkan `MASTER_IN_USE` dengan perlindungan FK.

`getImportTemplate(kind, format)` menghasilkan templat Mahasiswa atau Dosen. `importMasterRows(kind, file)` memeriksa format, struktur header, validitas baris, dan duplikasi. `previewMasterRows(kind, file)` menjalankan pemeriksaan yang sama tanpa menulis dan menandai tiap baris `valid`, `skipped`, atau `failed` untuk pratinjau sebelum konfirmasi. Berkas rusak atau kolom wajib hilang ditolak sebelum perubahan. Untuk berkas valid, baris valid dimasukkan dalam satu transaksi dengan conflict handling pada NIM/NIP, sedangkan baris invalid atau duplikat dilaporkan per nomor baris. Pada pengenal berulang dalam satu berkas, baris valid pertama yang dapat disimpan mendapat prioritas. Jika transaksi gagal, hasil melaporkan kegagalan operasi dan mempertahankan data awal. Aturan kolom dan batas berkas mengikuti [Templat Impor](../templates/IMPORT_TEMPLATES_SPECIFICATION.md). Modul menyatukan aturan persisten yang juga dipakai oleh input manual.

Rujukan US-MD-001–007 dan seluruh AC terkait.

## 5.4 Kelas

Pemilik `kelas`, `kelas_mahasiswa`, dan `kelas_dosen`.

| Operasi | Kontrak |
| --- | --- |
| `createClass(input)`, `updateClassInfo(classId, input)` | Cek data master dan hubungan Mata Kuliah dengan Program Studi. Kelas baru memakai semester aktif yang dipilih. Jika semester aktif belum tersedia, jelaskan prasyaratnya. Hitung dan simpan Nama Kelas saat membuat atau mengubah Program Studi atau Tahun Angkatan. UUID tetap. |
| `listClasses(filters)`, `getClassContext(classId)` | Sajikan informasi kelas, Semester, Program Studi, Mata Kuliah, PJMK, Pengampu, dan jumlah peserta aktif. Filter semester dan prodi tervalidasi. Kelas tanpa PJMK memakai penanda kosong dan kelas tanpa peserta menampilkan nol. Filter tanpa hasil mengembalikan daftar kosong. |
| `listClassPickerOptions(filters)` | Sajikan pilihan kelas untuk dialog Akses Cepat Kelas. Terapkan Semester, Program Studi, Mata Kuliah, dan pencarian nama atau Tahun Angkatan pada seluruh cakupan sebelum membatasi hasil. Turunkan pilihan Program Studi dan Mata Kuliah dari kelas pada cakupan terpilih. |
| `listActiveRoster(classId)`, `lockRosterForGradeWrite(classId, tx)` | Baca peserta aktif terurut NIM lalu ID, beserta versi roster. Operasi lock memakai transaksi tulis Nilai yang sudah dibuka dan mengembalikan identitas anggota aktif serta versi roster yang dilindungi lock. |
| `addStudents(classId, studentIds)`, `removeStudent(classId, studentId)` | Pilihan mahasiswa dapat disaring menurut Program Studi dan Tahun Angkatan. Setiap mahasiswa terpilih harus ada di master dan hanya boleh aktif sekali per kelas. Tambah kembali mengaktifkan entri yang ada. Hapus menonaktifkan keanggotaan. Operasi roster mengunci kelas dan mengubah versi roster dalam transaksi. |
| `setPjmk(classId, lecturerId)`, `addLecturers(classId, lecturerIds)`, `removeAssignment(classId, assignmentId)` | Tampilkan dan cari pilihan dosen menurut departemen. Maksimal satu PJMK. Pengampu dapat lebih dari satu dan bertindak sebagai Penguji pada DHUN. |
| `countClassesInActiveSemesters()` | Hitung kelas untuk semua semester aktif bagi Dasbor. |

Operasi ini menyembunyikan pembentukan nama, aturan kelayakan, dan kendali konkurensi roster. Baca [model Kelas](06-data-model.md#64-kelas) untuk constraint dan transaksi bersama Nilai. Rujukan US-KL-001–004 dan seluruh AC terkait.

## 5.5 Nilai

Pemilik `nilai` dan aturan ambang konversi. `getGradeSheet(classId)` membaca roster aktif dan memasangkan setiap peserta dengan nilai tersimpan pada pasangan kelas dan mahasiswa. Hasil memuat versi roster serta versi tiap nilai. Peserta aktif tanpa nilai tetap mendapat baris. Tab Input Nilai mengambil konteks dari detail kelas, menyajikan keadaan kosong untuk kelas tanpa peserta, dan memberi penanda nilai belum tersedia. Panggilan ini juga dipakai Dokumen Operasional dalam transaksi baca yang sama.

`saveGradeStatus(classId, { studentId, status })` dimiliki modul ini. Status `belum_input`, `sementara`, atau `final` disimpan per baris mahasiswa tanpa mengubah nilai atau revisinya. Peserta yang tidak aktif ditolak.

`saveGradeEdits(classId, { rosterVersion, edits })` menerima baris yang diedit saja. Setiap baris berisi identitas mahasiswa, revisi nilai sebelumnya atau `null`, serta nilai angka atau nilai huruf. Server mengunci kelas, memeriksa versi roster, keanggotaan aktif, revisi nilai, input ganda, dan validitas nilai. Semua perubahan dikomit bersama. Versi yang sudah berubah memberi `GRADE_SHEET_CONFLICT`. UI mengambil ulang lembar dan mempertahankan draft agar Administrator bisa meninjau perbedaannya. UI tetap menggunakan satu tombol **Simpan nilai**. Nilai 0 sah, dan nilai huruf langsung menyimpan kolom angka kosong.

| Ambang angka inklusif | Huruf |
| --- | --- |
| 85 | A |
| 75 | B+ |
| 65 | B |
| 55 | C+ |
| 45 | C |
| 35 | D |
| 0 | E |

Gunakan ambang tertinggi yang terpenuhi. Input angka menangani 0–100 dengan maksimal dua digit desimal sesuai penyimpanan nilai awal. Roster yang dihapus menyembunyikan nilai pada lembar dan dokumen aktif. Tambah kembali ke kelas yang sama memunculkan nilai tersimpan. Modul menyimpan aturan validasi, versi, konversi, dan batch agar pemanggil cukup memakai dua operasi. Rujukan US-OP-003, AC-OP-003.01–07, AC-OP-002.03, AC-OP-004.02.

## 5.6 Dokumen Operasional

Memiliki aturan penyusunan data dokumen dan renderer. `getDocumentModel` menggabungkan data Kelas dan Nilai dari satu snapshot. `renderDownload` menghasilkan PDF atau XLSX dari model yang sama. Pratinjau dan Print memakai proyeksi yang sama dengan unduhan. Jenis ujian berlaku pada DHUN. Lihat [kontrak Dokumen Operasional](13-operational-documents.md) untuk tipe dan hasilnya. Rujukan US-OP-001, US-OP-002, US-OP-004 dan seluruh AC terkait.

## 5.7 Arsip

Pemilik `arsip_dokumen`, `arsip_operasi`, dan `arsip_ringkasan_kelas`. `upload`, `openPreview`, dan `remove` bekerja pada kelas dan entri tertentu. `listHistory` mengurutkan terbaru dahulu. `getCompleteness`, `listArchiveSummary`, `getWorkspaceSummary`, dan `exportArchiveSummary` memakai status yang diturunkan per jenis dan cakupan filter yang sama; `getWorkspaceSummary` mengembalikan baris dan agregat kelengkapan Workspace dari satu snapshot baca yang sama. Rekap kosong menghasilkan ekspor valid dengan header.

Modul menyimpan orkestrasi DB/S3, validasi jenis berkas, idempotensi mutasi dan pemulihan. Port objek memiliki adapter SeaweedFS dan adapter uji. Kontrak lengkap ada di [Arsip](12-archive-storage.md). Rujukan US-AR-001–005 dan seluruh AC terkait.

## 5.8 Dasbor

`getOperationalSummary()` memakai API baca Data Master, Kelas, dan Arsip dalam snapshot yang konsisten. Kembalikan jumlah Program Studi, kelas pada semua semester aktif, mahasiswa berstatus aktif, serta ringkasan arsip kelas pada semester aktif. Nilai nol dan keadaan kosong merupakan hasil yang valid. Saat data gagal dibaca, kembalikan kesalahan umum dan tampilkan tindakan coba lagi. Agregasi ditangani modul agar tampilan cukup memakai satu hasil. Rujukan US-DASH-001, AC-DASH-001.01–03.

## 5.9 Operasi Sistem

### 5.9.1 GET /health

Endpoint loopback tanpa login. Probe PostgreSQL dengan query ringan, Supabase Auth dengan pemeriksaan kesehatan layanan, dan SeaweedFS dengan pemeriksaan bucket yang dikonfigurasi. Probe berjalan paralel dengan timeout per dependensi. Respons `200` jika aplikasi siap dan semua dependensi siap, atau `503` jika suatu dependensi gagal atau stack uji sedang dalam pemeliharaan. Respons bebas detail koneksi dan memakai `Cache-Control: no-store`.

```json
{
  "status": "unavailable",
  "dependencies": {
    "postgres": "ok",
    "supabaseAuth": "ok",
    "seaweedfs": "unavailable"
  }
}
```

Nilai `status` adalah `ok` atau `unavailable`. Nilai dependensi juga `ok` atau `unavailable`. Dalam pemeliharaan, respons menambahkan `"reason": "maintenance"`.

### 5.9.2 POST /admin/reset-state

Rute khusus build stack uji lokal. Body `{"seed":"dev"}` atau `{"seed":"qa"}`, dengan `Authorization: Bearer <token-lokal>`. Pemanggilan menunggu sampai rangkaian reset selesai atau gagal. Kembalikan `200 {"status":"ready","seed":"qa"}` setelah database, akun uji, dan bucket bersih atau disiapkan ulang sesuai seed, serta probe dependensi berhasil. Input invalid memberi `400`, kredensial salah `401`, reset yang masih berjalan `409`, dan kegagalan pemulihan `503` dengan fase aman dan petunjuk ulang.

Sebelum reset, periksa identitas stack uji dan akses ke target. Ambil lock reset, catat pemeliharaan, dan tutup penerimaan pekerjaan baru. Operasi aplikasi dan pemulih Arsip memakai izin bersama selama operasi berlangsung, termasuk I/O objek. Reset menunggu izin aktif selesai sebelum mutasi pertama. Catat seed dan progres pada skema kontrol yang bertahan di luar reset. Reset aplikasi dengan runner migrasi dan seed resmi, reset akun pada proyek Auth uji, serta kosongkan bucket uji. Langkah harus idempoten. Setelah kegagalan parsial, stack tetap dalam pemeliharaan dan pemanggilan dengan seed yang sama melanjutkan dari fase tersimpan. Lepas pemeliharaan hanya setelah semua langkah terverifikasi. Gunakan kredensial reset tersendiri. Lihat [konfigurasi build](11-environment-configuration.md) dan [kontrol keamanan](07-security.md).

Health dan reset memusatkan probe, persiapan, pelaporan, serta pemulihan. Reset memakai port pengelolaan stack uji dengan adapter uji untuk mensimulasikan kegagalan lintas langkah. Dasar kontrak adalah keputusan operasional lokal dan AC-UMUM.03.

## 5.10 Kehadiran Dosen

Pemilik riwayat scan daftar hadir dosen dan rekap jumlah kehadiran per kelas. `listAttendanceScans(classId)` membaca riwayat unggahan kelas yang diminta. `uploadAttendanceScan(classId, file)` memvalidasi PDF/JPG/JPEG/PNG hingga 5 MB, menyimpan objek privat, lalu menambah satu entri riwayat tanpa menggantikan entri sebelumnya. `openAttendanceScanPreview(classId, scanId)` hanya membuka berkas milik kelas pada path. `getLecturerAttendance(classId)` menggabungkan peran PJMK dan pengampu per dosen dan memasangkan rekap tersimpan; kolom kosong bernilai `null`. `saveLecturerAttendance(classId, entries)` menerima bilangan bulat mulai dari 0 atau `null`, menolak angka negatif, pecahan, duplikasi, dan dosen di luar penugasan kelas, serta tidak memerlukan scan. Rujukan AC-UI-001.13.

## 5.11 Jejak kriteria penerimaan

| AC | Kontrak utama |
| --- | --- |
| AC-AUTH-001.01–04 | [Identitas & Akses](#52-identitas--akses) dan [siklus sesi](09-authentication-and-authorization.md#92-siklus-sesi) |
| AC-MD-001.01–04, AC-MD-002.01–04, AC-MD-003.01–04, AC-MD-004.01–04, AC-MD-006.01–04 | [Data Master](#53-data-master) dan [skema master](06-data-model.md#63-data-master) |
| AC-MD-005.01–05, AC-MD-007.01–04 | [Data Master](#53-data-master) dan [Templat Impor](../templates/IMPORT_TEMPLATES_SPECIFICATION.md) |
| AC-KL-001.01–04, AC-KL-002.01–04, AC-KL-003.01–05, AC-KL-004.01–04 | [Kelas](#54-kelas) dan [skema kelas](06-data-model.md#64-kelas) |
| AC-OP-001.01–05, AC-OP-002.01–04, AC-OP-004.01–02 | [Dokumen Operasional](13-operational-documents.md) |
| AC-OP-003.01–07 | [Nilai](#55-nilai) dan [skema nilai](06-data-model.md#65-nilai) |
| AC-UI-001.13 | [Nilai](#55-nilai), [Kehadiran Dosen](#510-kehadiran-dosen), dan [skema terkait](06-data-model.md#67-kehadiran-dosen) |
| AC-AR-001.01–04, AC-AR-002.01–04, AC-AR-003.01–05, AC-AR-004.01–04, AC-AR-005.01–05 | [Arsip](12-archive-storage.md) dan [skema arsip](06-data-model.md#66-arsip) |
| AC-DASH-001.01–03 | [Dasbor](#58-dasbor) |
| AC-UMUM.01–04 | [Keamanan](07-security.md), [konsistensi dan performa](08-non-functional-requirements.md) |
