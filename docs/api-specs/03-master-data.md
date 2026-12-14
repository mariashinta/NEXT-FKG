# 03. Data Master

Semua operasi di halaman ini memerlukan `actor: Administrator` sebagai argumen pertama dan mengembalikan `Promise<Result<T>>`. Server Components membaca melalui modul. Server Actions melakukan mutasi CRUD dan penetapan status. Route Handlers menangani impor dan unduhan templat. [Konvensi](01-conventions.md) · [Definisi Modul §5.3](../technical-specs/05-module-definitions.md#53-data-master) · [Model Data §6.3](../technical-specs/06-data-model.md#63-data-master)

## 3.1 DTO, input dan penyaring per entitas

`MasterEntity` memilih skema input dan DTO pada waktu kompilasi serta saat validasi. Field API memakai camelCase. Panjang, tipe, dan default mengikuti bagian model pada tiap baris entitas. Semua DTO mencakup `id: UUID`, `createdAt: DateTime`, `updatedAt: DateTime` dan semua field bisnis entitas. Kolom yang mengizinkan NULL muncul sebagai `null` jika belum diisi. Nama tipe sesuai urutan entitas adalah `ProgramDto`, `SemesterDto`, `CourseDto`, `StudentDto`, dan `LecturerDto`.

| Entitas dan model | Field create wajib | Field create opsional dan default | Filter list opsional, di luar paginasi | Urutan list |
| --- | --- | --- | --- | --- |
| `program` · [Program Studi](../technical-specs/06-data-model.md#631-program_studi--program-studi) | `code: string`, `name: string`, `level: "PPDGS" \| "S2" \| "S3"`, `defaultCapacity: integer > 0` | | `level`, `search: string` pada kode atau nama | kode ASC, id ASC |
| `semester` · [Semester](../technical-specs/06-data-model.md#632-tahun_ajaran--semester) | `startYear: integer`, `endYear: integer` = tahun mulai + 1, `term: "Ganjil" \| "Genap"` | `active: boolean = false` | `active: boolean` | tahun mulai DESC, Ganjil sebelum Genap, id ASC |
| `course` · [Mata Kuliah](../technical-specs/06-data-model.md#633-mata_kuliah--mata-kuliah) | `code: string`, `name: string`, `programId: UUID` | | `programId`, `search: string` pada kode atau nama | kode ASC, id ASC |
| `student` · [Mahasiswa](../technical-specs/06-data-model.md#634-mahasiswa--mahasiswa) | `nim: string`, `name: string`, `cohortYear: integer`, `programId: UUID` | `status: "aktif" \| "cuti" \| "lulus" \| "mengundurkan_diri" = "aktif"`, `email: string \| null = null`, `phone: string \| null = null` | `programId`, `cohortYear`, `status`, `search: string` pada NIM atau nama | NIM ASC, id ASC |
| `lecturer` · [Dosen](../technical-specs/06-data-model.md#635-dosen--dosen) | `nip: string`, `name: string`, `department: string` | `active: boolean = true` | `department: string`, `active: boolean`, `search: string` pada NIP atau nama | NIP ASC, id ASC |

Penyaring `search` mencocokkan substring tanpa membedakan kapitalisasi. Filter lain memakai kesamaan nilai. Filter digabung dengan AND. Pertahankan nol di depan NIM dan NIP. Validasi manual dan impor berbagi aturan nilai persisten. Validasi `email` jika terisi dan batas angkatan Mahasiswa mengikuti [Templat Impor](../templates/IMPORT_TEMPLATES_SPECIFICATION.md#1-templat-impor-mahasiswa). DTO Mata Kuliah mengikuti AC-MD-003.01. Contoh DTO Program Studi.

```json
{
  "id": "68cc047d-0864-4207-a41b-1674139a1fac",
  "code": "S2-MIKG",
  "name": "Magister Ilmu Kedokteran Gigi",
  "level": "S2",
  "defaultCapacity": 30,
  "createdAt": "2026-11-22T02:00:00Z",
  "updatedAt": "2026-11-22T02:00:00Z"
}
```

## 3.2 list

**Signature** `list(actor, entity, filters?) → Page<EntityDto>`. Memuat daftar pengelolaan untuk salah satu dari lima entitas §3.1.

<a id="program-studi-list-signature"></a>
**Signature Program Studi** `programDataService.list(actor: Administrator, filters?: ProgramFilters): Promise<Result<Page<ProgramDto>>>`. Service persisten mengikat `entity` ke `"program"`.

<a id="semester-list-signature"></a>
**Signature Semester** `semesterDataService.list(actor: Administrator, filters?: SemesterFilters): Promise<Result<Page<SemesterDto>>>`. Filter `active` dan paginasi mengikuti §3.1 dan §1.3.
<a id="mahasiswa-list-signature"></a>
**Signature Mahasiswa** `studentDataService.list(actor: Administrator, filters?: StudentFilters): Promise<Result<Page<StudentDto>>>`.

<a id="lecturer-list-signature"></a>
**Signature Dosen** `lecturerDataService.list(actor: Administrator, filters?: LecturerFilters): Promise<Result<Page<LecturerDto>>>`. Filter departemen, status aktif, pencarian dan paginasi mengikuti §3.1 dan §1.3.

<a id="lecturer-summary-signature"></a>
**Ringkasan Dosen** `lecturerDataService.listSummary(actor: Administrator): Promise<Result<LecturerSummary>>`. `LecturerSummary` berisi `total: number` dan `departments: string[]`. Operasi menghitung semua dosen, aktif maupun nonaktif, dan membaca nama departemen unik dalam urutan naik tanpa filter atau paginasi, sesuai konteks RLS Administrator. Jika belum ada dosen, hasilnya `{ total: 0, departments: [] }`. Kegagalan baca menghasilkan `INTERNAL_ERROR`.

<a id="course-list-signature"></a>
**Signature Mata Kuliah** `courseDataService.list(actor: Administrator, filters?: CourseFilters): Promise<Result<Page<CourseDto>>>`. Filter prodi, pencarian dan paginasi mengikuti §3.1 dan §1.3.

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `entity` | `MasterEntity` | Ya | Pilih baris §3.1 |
| `filters` | Filter entitas dan paginasi | Tidak | Gunakan §3.1 dan [§1.3](01-conventions.md#13-paginasi-dan-urutan) |

Validasi filter, baca baris dan total pada cakupan yang sama, urutkan, lalu ambil halaman. Contoh data untuk filter tanpa kecocokan `{ items: [], page: 1, limit: 25, total: 0 }`. Kegagalan mengikuti [kode bersama](01-conventions.md#14-status-http-dan-kode-bersama). [US-MD-001–004, US-MD-006 · Sprint 1](../business/acceptance-criteria.md#sprint-1-fondasi--data-master) · [AC-UMUM.02](../business/acceptance-criteria.md#kriteria-umum-lintas-fitur)

## 3.3 get

**Signature** `get(actor, entity, id) → EntityDto`. Memuat satu data untuk rincian atau form edit. `entity: MasterEntity` dan `id: UUID` wajib. Validasi ID, cari pada entitas terpilih, lalu kembalikan DTO §3.1. Contoh sukses memakai DTO Program Studi pada §3.1. Kembalikan `NOT_FOUND` jika ID tidak ada. [US-MD-001–004, US-MD-006 · Sprint 1](../business/acceptance-criteria.md#sprint-1-fondasi--data-master)

<a id="program-studi-get-signature"></a>
**Signature Program Studi** `programDataService.get(actor: Administrator, id: UUID): Promise<Result<ProgramDto>>`. Service persisten mengikat `entity` ke `"program"`.

<a id="semester-get-signature"></a>
**Signature Semester** `semesterDataService.get(actor: Administrator, id: UUID): Promise<Result<SemesterDto>>`.
<a id="mahasiswa-get-signature"></a>
**Signature Mahasiswa** `studentDataService.get(actor: Administrator, id: UUID): Promise<Result<StudentDto>>`.

<a id="lecturer-get-signature"></a>
**Signature Dosen** `lecturerDataService.get(actor: Administrator, id: UUID): Promise<Result<LecturerDto>>`.

<a id="course-get-signature"></a>
**Signature Mata Kuliah** `courseDataService.get(actor: Administrator, id: UUID): Promise<Result<CourseDto>>`.

## 3.4 create

**Signature** `create(actor, entity, input) → EntityDto`. Menyimpan data master baru dari form tambah.

<a id="program-studi-create-signature"></a>
**Signature Program Studi** `programDataService.create(actor: Administrator, input: ProgramInput): Promise<Result<ProgramDto>>`. Service persisten mengikat `entity` ke `"program"`.

<a id="semester-create-signature"></a>
**Signature Semester** `semesterDataService.create(actor: Administrator, input: SemesterInput): Promise<Result<SemesterDto>>`. Status awal mengikuti input dan default tidak aktif.
<a id="mahasiswa-create-signature"></a>
**Signature Mahasiswa** `studentDataService.create(actor: Administrator, input: StudentInput): Promise<Result<StudentDto>>`.

<a id="lecturer-create-signature"></a>
**Signature Dosen** `lecturerDataService.create(actor: Administrator, input: LecturerInput): Promise<Result<LecturerDto>>`. Status `active` default `true`.

<a id="course-create-signature"></a>
**Signature Mata Kuliah** `courseDataService.create(actor: Administrator, input: CourseInput): Promise<Result<CourseDto>>`. Input mengikuti DTO Mata Kuliah §3.1 dan tidak mencakup SKS.

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `entity` | `MasterEntity` | Ya | Pilih baris §3.1 |
| `input` | Input create entitas | Ya | Field dan default mengikuti §3.1 |

Validasi nilai dan relasi, lalu insert dalam transaksi dengan constraint unik dan FK. Kembalikan DTO baru setelah commit, misalnya §3.1. Semester menerima status awal dan dapat aktif bersamaan dengan semester lain.

| Kode | Kondisi |
| --- | --- |
| `VALIDATION_ERROR` | Field, lintas field, atau relasi tidak sah |
| `CONFLICT` | Kode prodi atau Mata Kuliah, kombinasi tahun dan jenis Semester, NIM, atau NIP sudah ada |

[AC-MD-001.01,.03 · AC-MD-002.01,.03 · AC-MD-003.01,.02 · AC-MD-004.01,.02 · AC-MD-006.01,.02](../business/acceptance-criteria.md#sprint-1-fondasi--data-master)

## 3.5 update

**Signature** `update(actor, entity, id, changes) → EntityDto`. Menyimpan perubahan data terpilih dari form edit.

<a id="program-studi-update-signature"></a>
**Signature Program Studi** `programDataService.update(actor: Administrator, id: UUID, changes: ProgramChanges): Promise<Result<ProgramDto>>`. Service persisten mengikat `entity` ke `"program"`.

<a id="semester-update-signature"></a>
**Signature Semester** `semesterDataService.update(actor: Administrator, id: UUID, changes: SemesterChanges): Promise<Result<SemesterDto>>`. Perubahan status memakai §3.7.
<a id="mahasiswa-update-signature"></a>
**Signature Mahasiswa** `studentDataService.update(actor: Administrator, id: UUID, changes: StudentChanges): Promise<Result<StudentDto>>`.

<a id="lecturer-update-signature"></a>
**Signature Dosen** `lecturerDataService.update(actor: Administrator, id: UUID, changes: LecturerChanges): Promise<Result<LecturerDto>>`. Perubahan field dan status aktif mengikuti §3.1.

<a id="course-update-signature"></a>
**Signature Mata Kuliah** `courseDataService.update(actor: Administrator, id: UUID, changes: CourseChanges): Promise<Result<CourseDto>>`.

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `entity` | `MasterEntity` | Ya | Pilih entitas §3.1 |
| `id` | UUID | Ya | Identitas data |
| `changes` | Patch terhadap field input §3.1 | Ya | Minimal satu field. Aktivasi Semester memakai §3.7. Nilai `null` eksplisit mengosongkan field nullable |

Baca data yang akan diubah, gabungkan patch, validasi hasil dan relasi, lalu simpan dalam transaksi. Periksa kesesuaian kelas terkait jika prodi Mata Kuliah berubah. Kembalikan DTO setelah commit, misalnya DTO §3.1 dengan `defaultCapacity: 35` dan waktu pembaruan baru.

| Kode | Kondisi |
| --- | --- |
| `NOT_FOUND` | ID tidak ada pada entitas |
| `VALIDATION_ERROR` | Patch kosong, nilai akhir atau relasi tidak sah |
| `CONFLICT` | Hasil perubahan menabrak keunikan |
| `MASTER_IN_USE` | Penggantian prodi Mata Kuliah memutus kesesuaian dengan kelas yang masih merujuknya |
| `INVALID_TRANSITION` | Status yang diminta tidak diizinkan oleh [model status](../technical-specs/06-data-model.md#68-status-transisi-dan-indeks) |

[AC-MD-001.02–03 · US-MD-002 · AC-MD-003.02–03 · AC-MD-004.02–03 · AC-MD-006.02–03](../business/acceptance-criteria.md#sprint-1-fondasi--data-master)

## 3.6 remove

**Signature** `remove(actor, entity, id) → { id: UUID }`. Menghapus satu data master setelah Administrator mengonfirmasi pilihan. `entity: MasterEntity` dan `id: UUID` wajib. Validasi ID, hapus dalam transaksi dengan FK `RESTRICT`, lalu kembalikan identitas yang dihapus, misalnya `{ id: "68cc047d-0864-4207-a41b-1674139a1fac" }`.

<a id="program-studi-remove-signature"></a>
**Signature Program Studi** `programDataService.remove(actor: Administrator, id: UUID): Promise<Result<{ id: UUID }>>`. Service persisten mengikat `entity` ke `"program"`.

<a id="semester-remove-signature"></a>
**Signature Semester** `semesterDataService.remove(actor: Administrator, id: UUID): Promise<Result<{ id: UUID }>>`.
<a id="mahasiswa-remove-signature"></a>
**Signature Mahasiswa** `studentDataService.remove(actor: Administrator, id: UUID): Promise<Result<{ id: UUID }>>`.

<a id="lecturer-remove-signature"></a>
**Signature Dosen** `lecturerDataService.remove(actor: Administrator, id: UUID): Promise<Result<{ id: UUID }>>`.

<a id="course-remove-signature"></a>
**Signature Mata Kuliah** `courseDataService.remove(actor: Administrator, id: UUID): Promise<Result<{ id: UUID }>>`.

| Kode | Kondisi |
| --- | --- |
| `NOT_FOUND` | ID tidak ada pada entitas |
| `MASTER_IN_USE` | Masih ada referensi, termasuk riwayat peserta nonaktif untuk Mahasiswa dan penugasan untuk Dosen |

[AC-MD-001.04 · AC-MD-002.04 · AC-MD-003.04 · AC-MD-004.03–04 · AC-MD-006.03–04](../business/acceptance-criteria.md#sprint-1-fondasi--data-master)

## 3.7 setSemesterActive

**Signature** `setSemesterActive(actor, id, active) → SemesterDto`. Ubah status satu Semester dari pengelolaan Semester. `id: UUID` dan `active: boolean` wajib. Tetapkan status yang diminta dalam transaksi. Menetapkan ulang status yang sama boleh menjadi no-op. Kelas yang sudah terkait tetap dapat dibaca setelah penonaktifan. Contoh data sukses `{ id: "dd776cbf-e06d-40e7-ac8c-a2a68fde92b0", startYear: 2026, endYear: 2027, term: "Ganjil", active: true, createdAt: "2026-11-22T02:00:00Z", updatedAt: "2026-11-22T02:10:00Z" }`. Kembalikan `NOT_FOUND` untuk Semester yang tidak ada. [AC-MD-002.02–03](../business/acceptance-criteria.md#us-md-002-pengelolaan-tahun-ajaran-dan-semester-administrator-akademik-fkg) · [Model status](../technical-specs/06-data-model.md#68-status-transisi-dan-indeks)

<a id="semester-set-active-signature"></a>
**Signature Semester** `semesterDataService.setSemesterActive(actor: Administrator, id: UUID, active: boolean): Promise<Result<SemesterDto>>`.

## 3.8 activeSemesters

**Signature** `activeSemesters(actor) → SemesterDto[]`. Menyediakan seluruh semester aktif untuk pemilihan kelas baru atau agregasi internal. Input tambahan kosong. Baca semua semester aktif dengan urutan Semester §3.1. Contoh data `[]` jika belum ada Semester aktif. Kegagalan mengikuti [kode bersama](01-conventions.md#14-status-http-dan-kode-bersama). [AC-MD-002.03](../business/acceptance-criteria.md#us-md-002-pengelolaan-tahun-ajaran-dan-semester-administrator-akademik-fkg) · [AC-KL-001.01–02](../business/acceptance-criteria.md#us-kl-001-pembuatan-kelas-administrator-akademik-fkg)

<a id="semester-active-list-signature"></a>
**Signature Semester** `semesterDataService.activeSemesters(actor: Administrator): Promise<Result<SemesterDto[]>>`.

## 3.9 classCreationOptions

**Signature** `classCreationOptions(actor, filters?) → { semesters: SemesterDto[]; programs: ProgramDto[]; courses: CourseDto[] }`. Mengisi pilihan form buat Kelas. `filters.programId: UUID` opsional. Baca semester aktif dan semua Program Studi dari snapshot yang sama. Jika prodi dipilih, kembalikan Mata Kuliah prodi tersebut. Tanpa pilihan prodi, `courses` berisi `[]`. Pakai urutan §3.1. Contoh data tanpa master `{ semesters: [], programs: [], courses: [] }`. Form menampilkan prasyarat bila belum ada semester aktif. Kembalikan `NOT_FOUND` jika prodi pilihan sudah tidak ada. [AC-KL-001.01–02](../business/acceptance-criteria.md#us-kl-001-pembuatan-kelas-administrator-akademik-fkg)

**Signature Data Master** `courseDataService.classCreationOptions(actor: Administrator, filters?: ClassCreationOptionsFilters): Promise<Result<ClassCreationOptions>>`.

## 3.10 eligibleStudents

**Signature** `eligibleStudents(actor, filters) → Page<StudentDto>`. Menyediakan pilihan Tambah Peserta.

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `excludedStudentIds` | UUID[] | Ya | ID dari roster aktif kelas yang dibaca server. Gunakan `[]` untuk roster kosong |
| `programId`, `cohortYear` | UUID, integer | Tidak | Prodi dan Tahun Angkatan mahasiswa |
| `search` | string | Tidak | Cocokkan nama atau NIM sebelum paginasi |
| `page`, `limit` | integer | Tidak | [Paginasi](01-conventions.md#13-paginasi-dan-urutan) |

Pemanggil meminta [roster aktif](04-classes.md#46-listactiveroster) pada snapshot yang sama lalu meneruskan ID untuk dikecualikan. Data Master memilih Mahasiswa sesuai filter, pencarian nama atau NIM, dan eksklusi, lalu mengurutkan menurut NIM dan ID. Riwayat peserta nonaktif dapat dipilih lagi. Status administratif mahasiswa berdiri sendiri dari roster. Contoh data bila tidak ada pilihan `{ items: [], page: 1, limit: 25, total: 0 }`. Kegagalan mengikuti [kode bersama](01-conventions.md#14-status-http-dan-kode-bersama). [AC-KL-002.01–03](../business/acceptance-criteria.md#us-kl-002-pendaftaran-peserta-kelas-administrator-akademik-fkg) · [Model Mahasiswa](../technical-specs/06-data-model.md#634-mahasiswa--mahasiswa)

## 3.11 eligibleLecturers

**Signature** `eligibleLecturers(actor, filters?) → Page<LecturerDto>`. Menyediakan pilihan PJMK dan Dosen Pengampu. `department: string`, `search: string`, `page: integer`, `limit: integer` semuanya opsional. Baca Dosen aktif sesuai filter §3.1, lalu urutkan dengan NIP dan ID. Cek konflik penugasan saat mutasi pada [Kelas](04-classes.md). Contoh data tanpa dosen cocok `{ items: [], page: 1, limit: 25, total: 0 }`. Kegagalan mengikuti [kode bersama](01-conventions.md#14-status-http-dan-kode-bersama). [AC-KL-003.01–02](../business/acceptance-criteria.md#us-kl-003-penugasan-dosen-administrator-akademik-fkg)

<a id="lecturer-eligible-signature"></a>
**Signature Dosen** `lecturerDataService.eligibleLecturers(actor: Administrator, filters?: EligibleLecturerFilters): Promise<Result<Page<LecturerDto>>>`.

## 3.12 dashboardCounts

**Signature** `dashboardCounts(actor) → { programCount: number; activeStudentCount: number }`. Menyediakan dua agregat untuk Dasbor, tanpa input bisnis. Dalam snapshot baca yang diteruskan Dasbor, hitung semua Program Studi dan Mahasiswa berstatus administratif `aktif`. Contoh data `{ programCount: 3, activeStudentCount: 14 }`. Jika tabel kosong, kembalikan nol untuk hitungan yang bersangkutan. Kegagalan mengikuti [kode bersama](01-conventions.md#14-status-http-dan-kode-bersama). [AC-DASH-001.01–03](../business/acceptance-criteria.md#us-dash-001-ringkasan-operasional-administrator-akademik-fkg)

## 3.13 getImportTemplate

**Signature** `getImportTemplate(actor, kind, format) → Download`. Handler `GET /api/master-data/imports/{kind}/template?format={format}` melayani tombol unduh templat.

| Lokasi | Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- | --- |
| Path | `kind` | enum | Ya | `student` atau `lecturer` |
| Query | `format` | enum | Ya | Tepat satu nilai `xlsx` atau `csv`. Parameter berulang mengembalikan HTTP `400 VALIDATION_ERROR`. |

Pilih header, isi contoh, nama dan format sesuai [Templat Impor](../templates/IMPORT_TEMPLATES_SPECIFICATION.md). HTTP `200` mengirim berkas lengkap. Contoh `kind=student`, `format=csv` memberi `Content-Type: text/csv; charset=utf-8` dan `Content-Disposition: attachment; filename="template-import-mahasiswa.csv"`. Kegagalan mengikuti [kode bersama](01-conventions.md#14-status-http-dan-kode-bersama). [AC-MD-005.01 · AC-MD-007.01](../business/acceptance-criteria.md#sprint-1-fondasi--data-master)

## 3.14 importMasterRows

**Signature** `importMasterRows(actor, kind, file) → ImportReport`. Handler `POST /api/master-data/imports/{kind}` menerima formulir impor Mahasiswa atau Dosen.

| Lokasi | Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- | --- |
| Path | `kind` | enum | Ya | `student` atau `lecturer` |
| Multipart | `file` | File | Ya | Satu XLSX atau CSV UTF-8, 1–5.242.880 byte |

CSV dan lembar pertama XLSX dibatasi hingga 10.000 baris data dan 64 kolom. Request multipart dibatasi hingga 5.308.416 byte, termasuk overhead 65.536 byte. Isi XLSX setelah dekompresi dibatasi hingga 25.000.000 byte dan 256 entri ZIP. Periksa batas, format, struktur, dan header sebelum validasi bisnis atau transaksi.

Impor Mahasiswa dan Dosen memvalidasi baris lalu menyimpan data melalui repository PostgreSQL. Penyimpanan memakai satu transaksi dengan konteks RLS Administrator; dosen baru berstatus aktif.

Periksa berkas, header, dan struktur sebelum membuka transaksi. Validasi baris mengikuti [Templat Impor](../templates/IMPORT_TEMPLATES_SPECIFICATION.md). Petakan `kode_prodi` ke ID. Proses baris valid menurut urutan sumber. Untuk NIM/NIP berulang, baris valid pertama yang dapat disimpan mendapat prioritas. Constraint unik menangani duplikasi yang masuk bersamaan. Laporkan baris invalid dan duplikat sebagai gagal. Satu transaksi menyimpan semua baris yang lolos dan rollback bila penyimpanan gagal. Form membaca data terbaru setelah berhasil. Unggahan ulang berkas dapat melaporkan baris sebelumnya sebagai duplikat.

HTTP `200` mengembalikan rekap setelah berkas diproses, termasuk ketika semua baris gagal validasi atau duplikat. `ImportReport` berisi `inserted: integer`, `failed: integer`, dan `issues: Issue[]`. Kedua hitungan nonnegatif. `failed` menghitung baris sumber yang gagal, dan satu baris dapat memiliki beberapa pesan.

```json
{
  "data": {
    "inserted": 1,
    "failed": 1,
    "issues": [{ "row": 3, "field": "nim", "message": "NIM sudah terdaftar." }]
  }
}
```

| Kode | Status HTTP | Kondisi |
| --- | --- | --- |
| `VALIDATION_ERROR` | `400` | Berkas kosong, struktur rusak, atau header wajib hilang |
| `FILE_TOO_LARGE` | `413` | Berkas melampaui batas |
| `UNSUPPORTED_FILE_TYPE` | `415` | Format selain XLSX atau CSV UTF-8 |
| `INTERNAL_ERROR` / `DEPENDENCY_UNAVAILABLE` | `500` / `503` | Operasi gagal. Kembalikan kegagalan, dengan rollback transaksi jika sudah dimulai |

[US-MD-005, AC-MD-005.02–05 · US-MD-007, AC-MD-007.02–04](../business/acceptance-criteria.md#sprint-1-fondasi--data-master) · [Definisi Modul §5.3](../technical-specs/05-module-definitions.md#53-data-master)

## 3.15 previewMasterRows

**Signature** `previewMasterRows(actor, kind, file) → ImportPreview`. Handler `POST /api/master-data/imports/{kind}/preview` menerima berkas yang sama dengan impor dan mengembalikan validasi baris tanpa menyimpan data.

| Lokasi | Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- | --- |
| Path | `kind` | enum | Ya | `student` atau `lecturer` |
| Multipart | `file` | File | Ya | Satu XLSX atau CSV UTF-8, 1–5.242.880 byte |

Batas, format, header, dan validasi baris mengikuti [3.14](#314-importmasterrows) serta [Templat Impor](../templates/IMPORT_TEMPLATES_SPECIFICATION.md). Operasi ini hanya membaca: petakan `kode_prodi`, periksa NIM/NIP berulang di dalam berkas dan di basis data, lalu tandai setiap baris tanpa menulis apa pun. Baris valid pertama untuk satu NIM/NIP menjadi kandidat; pengulangan berikutnya berstatus `skipped`. Baris dengan nilai tidak valid atau program studi yang tidak ditemukan berstatus `failed`. Konfirmasi memakai [3.14](#314-importmasterrows) dan memvalidasi ulang, sehingga duplikasi yang muncul di antara pratinjau dan konfirmasi tetap ditangani.

HTTP `200` mengembalikan `ImportPreview` dengan field baris berikut:

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `row` | integer | Ya | Nomor baris sumber, positif |
| `identifier` | string | Ya | NIM untuk `student`, NIP untuk `lecturer`; boleh kosong bila tidak terbaca |
| `name` | string | Ya | Nama pada baris sumber |
| `department` | string atau null | Ya | `null` untuk `student`; departemen hasil unggahan untuk `lecturer` |
| `outcome` | enum | Ya | `valid`, `skipped`, atau `failed` |
| `reason` | string atau null | Ya | Alasan yang dapat ditampilkan; `null` untuk baris valid |

Contoh Mahasiswa (`kind=student`):

```json
{
  "data": {
    "valid": 1,
    "skipped": 1,
    "invalid": 0,
    "rows": [
      {
        "row": 2,
        "identifier": "042111001",
        "name": "Sarah",
        "department": null,
        "outcome": "valid",
        "reason": null
      },
      {
        "row": 3,
        "identifier": "042111001",
        "name": "Duplikat",
        "department": null,
        "outcome": "skipped",
        "reason": "NIM sudah terdaftar."
      }
    ]
  }
}
```

Contoh Dosen (`kind=lecturer`):

```json
{
  "data": {
    "valid": 1,
    "skipped": 0,
    "invalid": 0,
    "rows": [
      {
        "row": 2,
        "identifier": "197805122003121002",
        "name": "Prof. Dr. Ahmad Fauzi",
        "department": "Konservasi Gigi",
        "outcome": "valid",
        "reason": null
      }
    ]
  }
}
```

`outcome` bernilai `valid`, `skipped`, atau `failed`; `reason` berisi alasan untuk baris yang tidak valid atau `null` untuk baris valid. Hitungan nonnegatif dan menjumlah ke seluruh baris berkas.

| Kode | Status HTTP | Kondisi |
| --- | --- | --- |
| `VALIDATION_ERROR` | `400` | Berkas kosong, struktur rusak, atau header wajib hilang |
| `FILE_TOO_LARGE` | `413` | Berkas melampaui batas |
| `UNSUPPORTED_FILE_TYPE` | `415` | Format selain XLSX atau CSV UTF-8 |
| `INTERNAL_ERROR` / `DEPENDENCY_UNAVAILABLE` | `500` / `503` | Operasi gagal; tidak ada data yang ditulis |

[AC-UI-001.07](../task-breakdown/sprint-6.md) · [Definisi Modul §5.3](../technical-specs/05-module-definitions.md#53-data-master)
