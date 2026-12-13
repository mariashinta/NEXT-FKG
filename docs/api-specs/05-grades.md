# 05. Nilai

Akses Administrator melalui konteks dari sesi server. Server Component membaca lembar dan Server Action menyimpan edit. Dokumen Operasional membaca lembar melalui port yang sama. [Konvensi](01-conventions.md) · [Definisi Modul §5.5](../technical-specs/05-module-definitions.md#55-nilai) · [Model Nilai §6.5](../technical-specs/06-data-model.md#65-nilai)

## 5.1 getGradeSheet

**Signature** `getGradeSheet(actor, classId): Promise<Result<GradeSheet>>`. Muat tab Input Nilai atau proyeksi dokumen dari satu snapshot.

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `classId` | UUID | Ya | Kelas dari konteks detail. Semester dan Mata Kuliah dibaca dari kelas |

Baca roster aktif dalam urutan NIM ASC dan ID ASC. Pasangkan nilai pada pasangan kelas dan mahasiswa. Peserta tanpa nilai tetap mendapat baris dengan `grade: null`. Roster kosong memberi `rows: []`. Pengaktifan ulang peserta memunculkan nilai tersimpan untuk kelas yang sama. [AC-OP-003.05–07](../business/acceptance-criteria.md#us-op-003-pencatatan-dan-konversi-nilai-administrator-akademik-fkg) · [AC-KL-002.03–04](../business/acceptance-criteria.md#us-kl-002-pendaftaran-peserta-kelas-administrator-akademik-fkg)

```ts
type LetterGrade = "A" | "B+" | "B" | "C+" | "C" | "D" | "E";
type StoredGrade =
  | { method: "angka"; numericGrade: number; letterGrade: LetterGrade; revision: number }
  | { method: "huruf"; numericGrade: null; letterGrade: LetterGrade; revision: number };
type StatusNilai = "belum_input" | "sementara" | "final";
type GradeSheet = {
  classId: UUID;
  rosterVersion: number;
  rows: (RosterMember & { grade: StoredGrade | null; statusNilai: StatusNilai })[];
};
```

Baris memakai `RosterMember` bersama. Field `programName`, `cohortYear`, dan `status` opsional pada DTO itu tidak dibaca oleh lembar nilai, sehingga contoh berikut hanya memuat identitas peserta dan nilai.

Contoh data sukses untuk nilai huruf langsung.

```json
{
  "classId": "bcd15fab-903c-4a44-9d90-bef74919953c",
  "rosterVersion": 2,
  "rows": [{
    "studentId": "19840597-731b-4ed2-b025-34e449ae334a",
    "nim": "042111001",
    "name": "Sarah Amanda",
    "grade": { "method": "huruf", "numericGrade": null, "letterGrade": "B+", "revision": 1 },
    "statusNilai": "belum_input"
  }]
}
```

UI menampilkan penanda kosong saat komponen nilai tidak tersedia. `NOT_FOUND` jika kelas tidak ada. [Kode bersama](01-conventions.md#14-status-http-dan-kode-bersama)

## 5.2 saveGradeEdits

**Signature** `saveGradeEdits(actor, classId, { rosterVersion, edits }): Promise<Result<{ savedCount: number }>>`. Simpan satu batch dari tombol **Simpan nilai**.

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `classId` | UUID | Ya | Dari kelas yang dibuka |
| `rosterVersion` | integer ≥ 0 | Ya | Dari lembar yang diedit |
| `edits` | array | Ya | Minimal satu elemen, hanya baris yang berubah |
| `edits[].studentId` | UUID | Ya | Setiap mahasiswa muncul sekali |
| `edits[].revision` | integer ≥ 1 atau `null` | Ya | Revisi yang dibaca, atau `null` jika belum ada nilai |
| `edits[].method` | `"angka"` atau `"huruf"` | Ya | Menentukan varian input |
| `edits[].numericGrade` | desimal | Jika `angka` | 0–100 inklusif, maksimal dua angka desimal. Hilangkan pada varian huruf |
| `edits[].letterGrade` | `LetterGrade` | Jika `huruf` | Pilihan pada §5.1. Hilangkan pada varian angka |

1. Validasi skema batch dan tandai jalur input yang perlu dikoreksi. Buka transaksi tulis dan gunakan [lockRosterForGradeWrite](04-classes.md#47-lockrosterforgradewrite).
2. Dengan lock masih dipegang, cocokkan versi roster, keanggotaan aktif, dan revisi tiap nilai. Jika ada konflik, batalkan seluruh batch. UI membaca ulang lembar dan mempertahankan draft untuk ditinjau.
3. Untuk metode angka, hitung huruf dari ambang tertinggi yang terpenuhi menurut [Definisi Modul §5.5](../technical-specs/05-module-definitions.md#55-nilai). Nilai 0 menghasilkan E dan 100 menghasilkan A. Untuk metode huruf, simpan `numericGrade` sebagai `null`.
4. Insert dengan revisi 1 atau perbarui dengan revisi sebelumnya + 1, catat Administrator penyimpan, dan komit bersama. Kembalikan misalnya `{ savedCount: 1 }` setelah sukses. UI memuat ulang lembar serta pratinjau yang terdampak.

| Kode | Kondisi |
| --- | --- |
| `VALIDATION_ERROR` | Nilai di luar batas, kombinasi metode salah, ID ganda, atau skema tidak valid |
| `NOT_FOUND` | Kelas tidak ditemukan |
| `GRADE_SHEET_CONFLICT` | Versi roster atau revisi berubah, atau baris tidak lagi merupakan peserta aktif. Buka lembar terbaru dan tinjau draft |

Percobaan ulang payload yang telah dikomit memakai revisi lama dan dapat menghasilkan konflik. [AC-OP-003.01–07](../business/acceptance-criteria.md#us-op-003-pencatatan-dan-konversi-nilai-administrator-akademik-fkg) · [AC-OP-004.02](../business/acceptance-criteria.md#us-op-004-ekspor-formulir-nilai-dari-tab-input-nilai-administrator-akademik-fkg)

## 5.3 saveGradeStatus

**Signature** `saveGradeStatus(actor, classId, { studentId, status }): Promise<Result<{ studentId, statusNilai }>>`. Simpan status satu baris mahasiswa dari dropdown **Status nilai** pada tab Input Nilai.

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `classId` | UUID | Ya | Kelas yang dibuka |
| `studentId` | UUID | Ya | Peserta aktif pada kelas tersebut |
| `status` | `"belum_input"` · `"sementara"` · `"final"` | Ya | Salah satu dari ketiga pilihan |

1. Validasi skema masukan dan pastikan mahasiswa masih peserta aktif kelas.
2. Upsert satu baris `nilai_status` untuk pasangan kelas dan mahasiswa, lalu catat Administrator dan waktu perubahan.
3. Kembalikan `{ studentId, statusNilai }`. Nilai angka, nilai huruf, dan revisi baris tidak berubah. UI mempertahankan status yang dipilih dan menyegarkan tab bila perlu.

| Kode | Kondisi |
| --- | --- |
| `VALIDATION_ERROR` | Status tidak dikenal, UUID tidak sah, atau mahasiswa bukan peserta aktif |
| `NOT_FOUND` | Kelas tidak ditemukan |

Status `final` tidak mengunci nilai; edit nilai tetap mengikuti §5.2. [Model Status Nilai §6.5.2](../technical-specs/06-data-model.md#652-nilai_status--status-nilai-mahasiswa) · [AC-UI-001.13](../task-breakdown/sprint-6.md#ac-ui-00113--status-nilai-dan-kehadiran-mengikuti-prototipe)
