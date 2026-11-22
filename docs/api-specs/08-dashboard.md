# 08. Dasbor

## 8.1 getOperationalSummary

**Signature** `getOperationalSummary(actor: Administrator): Promise<Result<OperationalSummary>>`. Server Component memakai operasi ini saat Administrator membuka Dasbor. Akses diverifikasi dari sesi server. Operasi tidak menerima penyaring bisnis. [Konvensi](01-conventions.md) · [Definisi Modul §5.8](../technical-specs/05-module-definitions.md#58-dasbor)

| Field | Tipe | Wajib | Sumber |
| --- | --- | --- | --- |
| `actor` | `Administrator` | Ya | Hasil `requireAdministrator()` |
| Input tambahan | | Tidak | Cakupan kelas dan Arsip mengikuti seluruh Semester aktif |

Gunakan satu snapshot baca untuk [dashboardCounts](03-master-data.md#312-dashboardcounts), [countClassesInActiveSemesters](04-classes.md#413-countclassesinactivesemesters), daftar Semester aktif, dan [getCompleteness](07-archive.md#78-getcompleteness) pada setiap Semester aktif. Jumlahkan agregat Arsip lintas semester dari snapshot itu. Jumlah Program Studi dan Mahasiswa berstatus `aktif` berlaku untuk semua data master. Jika belum ada Semester aktif, hitungan kelas dan ringkasan Arsip bernilai nol. Tampilkan keadaan kosong pada indikator yang cakupannya kosong.

Contoh `OperationalSummary` untuk master terisi dan belum ada Semester aktif. Semua hitungan adalah integer nonnegatif. Field `archive` adalah `ArchiveCompleteness`.

```json
{
  "programCount": 3,
  "activeClassCount": 0,
  "activeStudentCount": 14,
  "archive": {
    "classCount": 0,
    "dhkUploaded": 0,
    "dhunUploaded": 0,
    "completeClassCount": 0
  }
}
```

| Kode | Kondisi |
| --- | --- |
| `DEPENDENCY_UNAVAILABLE` | Snapshot gagal dibaca. Tampilkan pesan umum dan tindakan coba lagi |
| `INTERNAL_ERROR` | Agregasi gagal. Minta ulang seluruh ringkasan ketika pengguna mencoba lagi |

[AC-DASH-001.01–03](../business/acceptance-criteria.md#us-dash-001-ringkasan-operasional-administrator-akademik-fkg) · [AC-UMUM.02–03](../business/acceptance-criteria.md#kriteria-umum-lintas-fitur)
