# 08. Dasbor

## 8.1 getOperationalSummary

**Signature** `getOperationalSummary(actor: Administrator): Promise<Result<OperationalSummary>>`. Server Component memakai operasi ini saat Administrator membuka Dasbor. Akses diverifikasi dari sesi server. Operasi tidak menerima penyaring bisnis. [Konvensi](01-conventions.md) · [Definisi Modul §5.8](../technical-specs/05-module-definitions.md#58-dasbor)

| Field | Tipe | Wajib | Sumber |
| --- | --- | --- | --- |
| `actor` | `Administrator` | Ya | Hasil `requireAdministrator()` |
| Input tambahan | | Tidak | Cakupan kelas dan Arsip mengikuti seluruh Semester aktif |

Gunakan satu snapshot baca untuk [dashboardCounts](03-master-data.md#312-dashboardcounts), [countClassesInActiveSemesters](04-classes.md#413-countclassesinactivesemesters), daftar Semester aktif, kelas semester aktif, [listArchiveSummary](07-archive.md#78-getcompleteness), dan [getCompleteness](07-archive.md#78-getcompleteness) pada setiap Semester aktif. Jumlahkan agregat Arsip lintas semester dari snapshot itu. Jumlah Program Studi dan Mahasiswa berstatus `aktif` berlaku untuk semua data master. Jika belum ada Semester aktif, hitungan kelas dan ringkasan Arsip bernilai nol.

Kelas semester aktif diambil dari seluruh Semester aktif dengan urutan bawaan daftar kelas (`nama_kelas ASC, id ASC`), lalu dibatasi tiga baris. Status DHK/DHUN setiap baris dicocokkan lewat ID kelas dari ringkasan Arsip per semester. Bila pembacaan ringkasan per kelas gagal, baris tetap tampil dengan `dhk` dan `dhun` bernilai `null`, dan komponen kelas menampilkan tindakan muat ulang.

Bagian `classes` dan `archive` adalah `Result` terpisah. Kegagalan salah satu bagian tidak membatalkan bagian lain; jumlah Program Studi, kelas aktif, dan mahasiswa aktif dibaca lebih dahulu. Kegagalan `dashboardCounts`, jumlah kelas, atau daftar Semester aktif mengembalikan kegagalan operasi global. Field `updatedAt` berisi waktu baca server yang berhasil dalam ISO 8601 dan tetap diisi ketika hanya satu bagian yang gagal.

`DashboardClassRow`:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `id` | UUID | ID kelas; dipakai tautan detail |
| `name` | string | Nama kelas dan angkatan |
| `cohortYear` | integer | Tahun angkatan |
| `courseName` | string | Nama Mata Kuliah |
| `programName` | string | Nama Program Studi |
| `pjmkName` | string \| null | Nama PJMK, atau `null` bila belum ditetapkan |
| `activeStudentCount` | integer | Jumlah peserta aktif dari data roster |
| `dhk` | `"menunggu"` \| `"sudah_unggah"` \| null | Status DHK; `null` bila ringkasan per kelas gagal dibaca |
| `dhun` | `"menunggu"` \| `"sudah_unggah"` \| null | Status DHUN; `null` bila ringkasan per kelas gagal dibaca |

Contoh `OperationalSummary` untuk master terisi dan belum ada Semester aktif. Semua hitungan adalah integer nonnegatif. Field `classes` adalah `Result<DashboardClassRow[]>` dan `archive` adalah `Result<ArchiveCompleteness>`.

```json
{
  "programCount": 3,
  "activeClassCount": 0,
  "activeStudentCount": 14,
  "updatedAt": "2026-12-11T08:00:00.000Z",
  "classes": { "ok": true, "data": [] },
  "archive": {
    "ok": true,
    "data": {
      "classCount": 0,
      "dhkUploaded": 0,
      "dhunUploaded": 0,
      "completeClassCount": 0
    }
  }
}
```

Contoh bagian yang gagal. Bentuk `error` mengikuti `ApiError` tanpa `issues`:

```json
{
  "classes": {
    "ok": false,
    "error": {
      "code": "CLASSES_UNAVAILABLE",
      "message": "Daftar kelas semester aktif belum dapat dimuat. Silakan coba lagi."
    }
  },
  "archive": {
    "ok": false,
    "error": {
      "code": "ARCHIVE_UNAVAILABLE",
      "message": "Status arsip semester aktif belum dapat dimuat. Silakan coba lagi."
    }
  }
}
```

| Kode | Tingkat | Kondisi |
| --- | --- | --- |
| `DEPENDENCY_UNAVAILABLE` | Operasi | Snapshot gagal dibaca. Tampilkan pesan umum dan tindakan coba lagi |
| `INTERNAL_ERROR` | Operasi | Agregasi gagal. Minta ulang seluruh ringkasan ketika pengguna mencoba lagi |
| `CLASSES_UNAVAILABLE` | Bagian `classes` | Daftar kelas semester aktif gagal dibaca. Pertahankan metrik dan kartu Arsip |
| `ARCHIVE_UNAVAILABLE` | Bagian `archive` | Ringkasan kelengkapan Arsip gagal dibaca. Pertahankan metrik dan tabel kelas |

[AC-UI-001.03](../task-breakdown/sprint-6.md#ac-ui-00103--dashboard-menampilkan-tabel-kelas-dan-ringkasan-arsip) · [AC-DASH-001.01–03](../business/acceptance-criteria.md#us-dash-001-ringkasan-operasional-administrator-akademik-fkg) · [AC-UMUM.02–03](../business/acceptance-criteria.md#kriteria-umum-lintas-fitur)
