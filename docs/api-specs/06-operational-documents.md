# 06. Dokumen Operasional

Kedua operasi menerima `actor: Administrator` dari sesi server. Kontrak sukses pada port modul adalah `Promise<T>`. Entry point Next.js memetakan kegagalan domain ke hasil UI atau HTTP sesuai [Konvensi](01-conventions.md). Bentuk dokumen, layout A4, dan isian manual mengikuti [Spesifikasi Teknis §13](../technical-specs/13-operational-documents.md) dan [Templat Cetak](../templates/PRINT_TEMPLATES_SPECIFICATION.md). [Konvensi](01-conventions.md) · [Definisi Modul §5.6](../technical-specs/05-module-definitions.md#56-dokumen-operasional)

## 6.1 Input dan proyeksi

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `classId` | UUID | Ya | Identitas pada detail kelas |
| `kind` | enum | Ya | `dhk`, `dhun`, atau `filled-grade-form` |
| `examType` | enum | Jika `kind=dhun` | `uas` atau `uts`. Hilangkan untuk dua jenis lainnya |
| `format` | enum | Untuk unduhan | `pdf` atau `xlsx` |

`DocumentRequest` adalah gabungan tiga varian yang dibedakan oleh `kind`, dengan `examType` pada DHUN. Semester, prodi, Mata Kuliah, peserta, dan penandatangan berasal dari kelas.

```ts
type DocumentClass = Pick<ClassContext, "id" | "name" | "cohortYear" |
  "semester" | "course" | "program" | "pjmk" | "lecturers">;
type DocumentGrade = { numericGrade: number | null; letterGrade: LetterGrade | null };
type OperationalDocumentModel = { context: DocumentClass } & (
  | { kind: "dhk"; students: RosterMember[]; meetingCount: 16 }
  | { kind: "dhun"; examType: "uas" | "uts"; students: (RosterMember & DocumentGrade)[] }
  | { kind: "filled-grade-form"; students: (RosterMember & DocumentGrade)[] }
);
```

PJMK dapat bernilai `null`. Pengampu pada konteks menjadi penguji untuk DHUN. Nilai kosong diproyeksikan sebagai `null` dan dirender dengan penanda kosong. Nilai 0 tampil sebagai 0, dan angka untuk nilai huruf langsung memakai penanda `—`. Template menyediakan bidang presensi, tanda tangan, berita acara, tanggal, dan catatan sebagai area isian. [Spesifikasi Teknis §13.3–4](../technical-specs/13-operational-documents.md#133-antarmuka)

## 6.2 getDocumentModel

**Signature** `getDocumentModel(actor, request: DocumentRequest) → OperationalDocumentModel`. Memuat pratinjau di detail kelas dan menyegarkan model sebelum **Print**. Input `request` wajib dan mengikuti §6.1, tanpa `format`.

Validasi varian, buka satu snapshot, baca [konteks Kelas dan roster](04-classes.md) serta [lembar Nilai](05-grades.md) untuk DHUN atau Formulir Nilai Terisi. Urutkan peserta menurut NIM lalu ID. DHK memuat 16 pertemuan. DHUN memuat jenis ujian beserta nilai. Formulir Nilai Terisi memuat seluruh peserta aktif setelah setidaknya satu peserta memiliki nilai tersimpan. UI menyegarkan model sebelum membuka dialog browser. Contoh data DHK `{ kind: "dhk", context, students: roster.students, meetingCount: 16 }` memakai `context` dari kelas aktif dan `roster.students` yang berisi peserta terurut.

| Kode | Kondisi |
| --- | --- |
| `VALIDATION_ERROR` | UUID, varian, atau jenis ujian salah |
| `NOT_FOUND` | Kelas tidak ada |
| `EMPTY_ROSTER` | Peserta aktif kosong. Tampilkan keadaan kosong dan hentikan Print |
| `NO_SAVED_GRADES` | Formulir Nilai Terisi diminta ketika belum ada nilai peserta aktif yang tersimpan |

[AC-OP-001.01–05 · AC-OP-002.01–04 · AC-OP-004.01–02](../business/acceptance-criteria.md#sprint-3-dokumen-operasional--nilai) · [AC-KL-003.04–05](../business/acceptance-criteria.md#us-kl-003-penugasan-dosen-administrator-akademik-fkg)

## 6.3 renderDownload

**Signature** `renderDownload(actor, request: DocumentRequest, format: DownloadFormat) → Download`. Handler `GET /api/classes/{classId}/documents/{kind}?format={format}` melayani **Unduh Dokumen**. Parameter `classId` dan `kind` ada pada path. `format` wajib pada query. Untuk DHUN, sertakan `examType` pada query. Tipe dan nilai mengikuti §6.1.

Bangun model §6.2 dari snapshot baru, lalu render berkas lengkap sebelum mengirim sukses. NIM disimpan sebagai string pada XLSX. Gunakan nama dari Templat Cetak, dengan Nama Kelas sebagai token kelas dan sanitasi nama berkas. HTTP `200` mengirim berkas, misalnya `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="DHK_S2-MIKG-2026_Metodologi-Penelitian_Ganjil-2026.pdf"`, dan `Cache-Control: no-store`.

| Kode | Status HTTP | Kondisi |
| --- | --- | --- |
| `VALIDATION_ERROR` | `400` | Path, format, atau jenis ujian tidak valid |
| `NOT_FOUND` | `404` | Kelas tidak ada |
| `EMPTY_ROSTER` | `422` | Kelas tidak memiliki peserta aktif |
| `NO_SAVED_GRADES` | `422` | Formulir Nilai Terisi diminta tanpa nilai yang tersimpan untuk peserta aktif |
| `INTERNAL_ERROR` | `500` | Render gagal. UI menawarkan coba lagi |
| `DEPENDENCY_UNAVAILABLE` | `503` | Snapshot belum dapat dibaca. UI menawarkan coba lagi |

Untuk transfer yang terputus setelah respons dimulai, UI dapat meminta ulang unduhan. Permintaan baru membaca snapshot baru. [AC-OP-001.02–05 · AC-OP-002.01–04 · AC-OP-004.01–02](../business/acceptance-criteria.md#sprint-3-dokumen-operasional--nilai) · [Alur dan Invarian](../technical-specs/13-operational-documents.md#134-alur-dan-invarian)
