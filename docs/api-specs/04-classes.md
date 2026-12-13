# 04. Kelas

Operasi berikut memerlukan `actor: Administrator` sebagai argumen pertama dan mengembalikan `Promise<Result<T>>`. Baca melalui fungsi modul. Form mutasi memakai Server Actions. Gunakan [kode bersama](01-conventions.md#14-status-http-dan-kode-bersama) untuk kesalahan akses, validasi, dan dependensi. [Definisi Modul §5.4](../technical-specs/05-module-definitions.md#54-kelas) · [Model Kelas §6.4](../technical-specs/06-data-model.md#64-kelas)

## 4.1 DTO

```ts
type ClassRecord = {
  id: UUID; semesterId: UUID; programId: UUID; courseId: UUID;
  cohortYear: number; name: string; rosterVersion: number;
  createdAt: DateTime; updatedAt: DateTime;
};
type AssignedLecturer = {
  assignmentId: UUID;
  lecturer: { id: UUID; nip: string; name: string; department: string };
};
type ClassContext = ClassRecord & {
  semester: { id: UUID; startYear: number; endYear: number; term: "Ganjil" | "Genap"; active: boolean };
  program: { id: UUID; code: string; name: string; level: "PPDGS" | "S2" | "S3" };
  course: { id: UUID; code: string; name: string };
  pjmk: AssignedLecturer | null;
  lecturers: AssignedLecturer[];
  activeStudentCount: number;
};
type RosterMember = {
  studentId: UUID;
  nim: string;
  name: string;
  programName?: string;
  cohortYear?: number;
  status?: "aktif" | "cuti" | "lulus" | "mengundurkan_diri";
};
type ActiveRoster = { classId: UUID; rosterVersion: number; students: RosterMember[] };
type RosterSnapshot = { rosterVersion: number; studentIds: UUID[] };
```

`name` memetakan `nama_kelas` dan menjadi Nama Kelas di UI. `pjmk: null`, `lecturers: []`, dan `activeStudentCount: 0` menyatakan keadaan kosong. Gunakan penanda kosong untuk PJMK. Daftar penugasan mengurutkan pengampu menurut NIP, lalu ID penugasan. Peran tersirat dari tempat di DTO, dengan `pjmk` atau `pengampu` pada tabel penugasan. [Model Kelas](../technical-specs/06-data-model.md#64-kelas) · [AC-KL-004.01,.03](../business/acceptance-criteria.md#us-kl-004-ringkasan-dan-pencarian-kelas-administrator-akademik-fkg)

## 4.2 createClass

**Signature** `createClass(actor, input) → ClassRecord`. Simpan kelas baru dari form tambah.

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `semesterId` | UUID | Ya | Semester aktif dari pilihan Data Master |
| `programId` | UUID | Ya | Program Studi |
| `courseId` | UUID | Ya | Mata Kuliah milik prodi tersebut |
| `cohortYear` | integer | Ya | Tahun Angkatan empat digit |

Baca master dan periksa prasyarat di transaksi tulis. Bentuk Nama Kelas menurut [§6.4.1](../technical-specs/06-data-model.md#641-kelas--nama-kelas), lalu simpan dengan ID baru dan `rosterVersion: 0`. Contoh hasil adalah `ClassRecord` pada §4.1 dengan `name: "S2 - MIKG - 2026"`, `cohortYear: 2026`, dan `rosterVersion: 0`. Segarkan daftar setelah commit.

| Kode | Kondisi |
| --- | --- |
| `VALIDATION_ERROR` | Input wajib kosong, format salah, atau Mata Kuliah tidak sesuai prodi |
| `NOT_FOUND` | Master yang dirujuk sudah tidak ada |
| `SEMESTER_INACTIVE` | Semester terpilih sudah tidak aktif. Tampilkan prasyarat aktivasi dan segarkan pilihan |

[AC-KL-001.01–03](../business/acceptance-criteria.md#us-kl-001-pembuatan-kelas-administrator-akademik-fkg)

## 4.3 updateClassInfo

**Signature** `updateClassInfo(actor, classId, changes) → ClassRecord`. Simpan perubahan pada informasi kelas.

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `classId` | UUID | Ya | Kelas dari halaman detail |
| `changes.programId` | UUID | Tidak | Program Studi baru |
| `changes.courseId` | UUID | Tidak | Mata Kuliah untuk prodi akhir |
| `changes.cohortYear` | integer | Tidak | Tahun Angkatan empat digit |

Kirim minimal satu field perubahan. Baca dan kunci kelas, gabungkan patch, periksa relasi akhir, lalu hitung ulang nama saat prodi atau angkatan berubah. Semester dan UUID berasal dari kelas yang sudah tersimpan. Kembalikan `ClassRecord` setelah commit, misalnya dengan `cohortYear: 2027` dan `name: "S2 - MIKG - 2027"` setelah edit angkatan. `NOT_FOUND` untuk kelas atau master yang tidak ada. `VALIDATION_ERROR` untuk patch kosong atau relasi akhir yang tidak cocok. [AC-KL-001.04](../business/acceptance-criteria.md#us-kl-001-pembuatan-kelas-administrator-akademik-fkg) · [Model Kelas §6.4.1](../technical-specs/06-data-model.md#641-kelas--nama-kelas)

## 4.4 listClasses

**Signature** `listClasses(actor, filters?) → Page<ClassContext>`. Memuat daftar Kelas dengan ringkasan dan penyaring.

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `semesterId`, `programId` | UUID | Tidak | Jika keduanya ada, terapkan sekaligus |
| `page`, `limit` | integer | Tidak | [Paginasi](01-conventions.md#13-paginasi-dan-urutan) |

Validasi filter, baca kelas, relasi dan jumlah roster aktif, lalu urutkan menurut Nama Kelas ASC, ID ASC pada cakupan hasil. Contoh data tanpa kecocokan `{ items: [], total: 0, page: 1, limit: 25 }`. Filter dengan UUID berformat salah memberi `VALIDATION_ERROR`. [AC-KL-004.01–04](../business/acceptance-criteria.md#us-kl-004-ringkasan-dan-pencarian-kelas-administrator-akademik-fkg)

## 4.5 getClassContext

**Signature** `getClassContext(actor, classId) → ClassContext`. Memberi detail kelas dan konteks untuk tab serta dokumen. Input wajib `classId: UUID`. Baca kelas, master, penugasan, dan jumlah peserta aktif dari satu snapshot. Contoh data berupa `ClassContext` §4.1 dengan `pjmk: null, lecturers: [], activeStudentCount: 0` untuk kelas baru. `NOT_FOUND` jika kelas tidak ada. [AC-KL-001.03 · AC-KL-003.05 · AC-KL-004.01,.03](../business/acceptance-criteria.md#sprint-2-pengelolaan-kelas--penugasan)

## 4.6 listActiveRoster

**Signature** `listActiveRoster(actor, classId) → ActiveRoster`. Memberi daftar peserta aktif untuk detail dan pembacaan modul lain. Input wajib `classId: UUID`. Ambil versi dan roster aktif pada satu snapshot, urutkan NIM ASC lalu ID mahasiswa ASC. Setiap anggota membawa `programName` dan `cohortYear` dari Program Studi serta angkatan Mahasiswa, dan `status` administratif Mahasiswa. Tiga field itu opsional pada DTO bersama karena lembar nilai tidak membacanya; operasi ini selalu mengisinya. Contoh hasil kosong `{ classId: "bcd15fab-903c-4a44-9d90-bef74919953c", rosterVersion: 0, students: [] }`. `NOT_FOUND` jika kelas tidak ada. [AC-KL-002.03–04](../business/acceptance-criteria.md#us-kl-002-pendaftaran-peserta-kelas-administrator-akademik-fkg) · [AC-OP-003.06](../business/acceptance-criteria.md#us-op-003-pencatatan-dan-konversi-nilai-administrator-akademik-fkg)

## 4.7 lockRosterForGradeWrite

**Signature** `lockRosterForGradeWrite(actor, classId, tx) → RosterSnapshot`. Digunakan oleh modul Nilai untuk memvalidasi roster selama penulisan. `classId: UUID` dan transaksi tulis `tx` yang sudah dibuka wajib. Kunci baris kelas sebelum query nilai dan baca anggota aktif beserta versi di bawah lock. Kembalikan ID dalam urutan roster. Contoh `{ rosterVersion: 2, studentIds: ["19840597-731b-4ed2-b025-34e449ae334a"] }`. Lock tetap dipegang hingga transaksi pemanggil berakhir. `NOT_FOUND` jika kelas tidak ada. [Model Nilai §6.5](../technical-specs/06-data-model.md#65-nilai) · [AC-KL-002.04 · AC-OP-003.05](../business/acceptance-criteria.md)

## 4.8 addStudents

**Signature** `addStudents(actor, classId, studentIds) → ActiveRoster`. Simpan peserta terpilih dari modal Tambah Peserta.

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `classId` | UUID | Ya | Kelas sasaran |
| `studentIds` | UUID[] | Ya | Minimal satu ID, setiap ID muncul sekali |

Kunci baris kelas, pastikan semua ID ada dan belum menjadi anggota aktif, lalu buat atau aktifkan ulang keanggotaan dalam satu transaksi. Naikkan `rosterVersion` sekali untuk batch berhasil. Setelah commit, kembalikan snapshot hasil, misalnya `{ classId: "bcd15fab-903c-4a44-9d90-bef74919953c", rosterVersion: 1, students: [{ studentId: "19840597-731b-4ed2-b025-34e449ae334a", nim: "042111001", name: "Sarah Amanda" }] }`.

| Kode | Kondisi |
| --- | --- |
| `VALIDATION_ERROR` | Daftar kosong, UUID salah, atau ID diulang dalam input |
| `NOT_FOUND` | Kelas atau salah satu mahasiswa tidak ada |
| `STUDENT_ALREADY_ENROLLED` | Setidaknya satu ID sudah aktif. Simpan ulang dengan pilihan yang sudah diperbarui |

[AC-KL-002.01–02,.04](../business/acceptance-criteria.md#us-kl-002-pendaftaran-peserta-kelas-administrator-akademik-fkg) · [Model Peserta](../technical-specs/06-data-model.md#642-kelas_mahasiswa--peserta-kelas)

## 4.9 removeStudent

**Signature** `removeStudent(actor, classId, studentId) → ActiveRoster`. Keluarkan peserta aktif dari kelas. `classId: UUID` dan `studentId: UUID` wajib. Kunci kelas, periksa keanggotaan, nonaktifkan baris, dan naikkan versi dalam satu transaksi. Nilai historis tetap disimpan. Contoh sukses setelah mengeluarkan satu-satunya peserta `{ classId: "bcd15fab-903c-4a44-9d90-bef74919953c", rosterVersion: 2, students: [] }`.

| Kode | Kondisi |
| --- | --- |
| `NOT_FOUND` | Kelas atau pasangan kelas dan mahasiswa tidak ada |
| `INVALID_TRANSITION` | Peserta sudah nonaktif |

[AC-KL-002.03–04](../business/acceptance-criteria.md#us-kl-002-pendaftaran-peserta-kelas-administrator-akademik-fkg) · [Model status](../technical-specs/06-data-model.md#67-status-transisi-dan-indeks)

## 4.10 setPjmk

**Signature** `setPjmk(actor, classId, lecturerId) → ClassContext`. Tetapkan atau ganti PJMK dari pilihan dosen aktif. `classId: UUID` dan `lecturerId: UUID` wajib. Validasi kelas serta dosen. Dalam satu transaksi, pertahankan penugasan yang sama atau ganti penugasan PJMK yang ada. Batas satu PJMK dijaga constraint. Hasil sukses adalah `ClassContext` §4.1 dengan `pjmk` berisi identitas penugasan dan dosen pilihan. Penugasan pengampu dosen yang sama dikelola melalui §4.11 dan §4.12.

| Kode | Kondisi |
| --- | --- |
| `NOT_FOUND` | Kelas atau dosen tidak ada |
| `INVALID_TRANSITION` | Dosen nonaktif dipilih untuk penugasan baru |
| `CONFLICT` | Perubahan bersamaan menabrak batas satu PJMK |

[AC-KL-003.01,.05](../business/acceptance-criteria.md#us-kl-003-penugasan-dosen-administrator-akademik-fkg) · [Model Penugasan](../technical-specs/06-data-model.md#643-kelas_dosen--penugasan-dosen)

## 4.11 addLecturers

**Signature** `addLecturers(actor, classId, lecturerIds) → ClassContext`. Tambah Dosen Pengampu dari pilihan modal. `classId: UUID` dan `lecturerIds: UUID[]` wajib. Daftar berisi minimal satu ID unik. Validasi kelas, keberadaan, dan status semua dosen. Simpan batch penugasan `pengampu` dalam satu transaksi. Pengampu digunakan sebagai penguji pada DHUN. Contoh data sukses adalah `ClassContext` §4.1 dengan `lecturers` memuat seluruh pengampu setelah commit.

| Kode | Kondisi |
| --- | --- |
| `VALIDATION_ERROR` | Daftar kosong, berulang, atau UUID salah |
| `NOT_FOUND` | Kelas atau salah satu dosen tidak ada |
| `INVALID_TRANSITION` | Dosen nonaktif dipilih untuk penugasan baru |
| `CONFLICT` | Pasangan kelas, dosen, dan peran sudah terdaftar |

[AC-KL-003.02,.04–05](../business/acceptance-criteria.md#us-kl-003-penugasan-dosen-administrator-akademik-fkg)

## 4.12 removeAssignment

**Signature** `removeAssignment(actor, classId, assignmentId) → ClassContext`. Hapus penugasan Dosen Pengampu yang dipilih. `classId: UUID` dan `assignmentId: UUID` wajib. Cocokkan ID penugasan dengan kelas, periksa peran, hapus secara transaksional, lalu sajikan konteks baru. Contoh data sukses adalah `ClassContext` §4.1 dengan `lecturers: []` setelah pengampu terakhir dihapus. Perubahan PJMK memakai §4.10.

| Kode | Kondisi |
| --- | --- |
| `NOT_FOUND` | Penugasan tidak ditemukan pada kelas |
| `INVALID_TRANSITION` | Penugasan sasaran mempunyai peran PJMK |

[AC-KL-003.03,.05](../business/acceptance-criteria.md#us-kl-003-penugasan-dosen-administrator-akademik-fkg) · [Model Penugasan](../technical-specs/06-data-model.md#643-kelas_dosen--penugasan-dosen)

## 4.13 countClassesInActiveSemesters

**Signature** `countClassesInActiveSemesters(actor) → number`. Memberi hitungan kelas untuk Dasbor. Input tambahan kosong. Gunakan snapshot baca dasbor untuk menghitung kelas milik semua semester berstatus aktif. Contoh hasil `0` jika belum ada semester aktif atau kelas di dalamnya. Kegagalan mengikuti [kode bersama](01-conventions.md#14-status-http-dan-kode-bersama). [AC-DASH-001.01–03](../business/acceptance-criteria.md#us-dash-001-ringkasan-operasional-administrator-akademik-fkg)

## 4.14 listClassPickerOptions

**Signature** `listClassPickerOptions(actor, filters) → ClassPickerOptions`. Memuat pilihan kelas untuk dialog **Akses Cepat Kelas** pada Dasbor. `semesterId: UUID` wajib; `programId`, `courseId`, dan `query` opsional; `limit` default 25 dengan maksimum 50.

```ts
type ClassPickerOptions = {
  classes: {
    items: { id: UUID; name: string; cohortYear: number; programId: UUID; courseId: UUID }[];
    total: number;
  };
  programs: { id: UUID; code: string; name: string }[];
  courses: { id: UUID; code: string; name: string }[];
};
```

Terapkan Semester, Program Studi, Mata Kuliah, dan pencarian pada seluruh cakupan sebelum membatasi hasil. `query` mencocokkan Nama Kelas tanpa membedakan huruf besar-kecil atau Tahun Angkatan, sehingga kelas di luar halaman pertama tetap ditemukan. Urutkan kelas menurut Nama Kelas ASC lalu ID ASC. Turunkan `programs` dari kelas pada Semester terpilih dan `courses` dari kelas pada Semester serta Program Studi terpilih. Baca ketiga hasil dari satu snapshot baca. Cakupan tanpa kelas memberi `classes: { items: [], total: 0 }`.

| Kode | Kondisi |
| --- | --- |
| `VALIDATION_ERROR` | `semesterId` atau filter UUID lain tidak sah, `query` melebihi 120 karakter, atau `limit` di luar 1–50 |
| `DEPENDENCY_UNAVAILABLE` | Database tidak tersedia |
| `INTERNAL_ERROR` | Pembacaan gagal |

[AC-UI-001.04](../task-breakdown/sprint-6.md#ac-ui-00104--pintasan-membuka-tab-untuk-kelas-terpilih)
