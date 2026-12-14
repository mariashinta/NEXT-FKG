# 10. Kehadiran Dosen

Akses Administrator melalui konteks dari sesi server. Tab **Dosen** pada detail kelas membaca riwayat scan dan rekap jumlah kehadiran. Unggah serta pratinjau berkas memakai Route Handler privat. [Konvensi](01-conventions.md) · [Model Data §6.7](../technical-specs/06-data-model.md#67-kehadiran-dosen) · [AC-UI-001.13](../task-breakdown/sprint-6.md#ac-ui-00113--status-nilai-dan-kehadiran-mengikuti-prototipe)

## 10.1 listAttendanceScans

**Signature** `listAttendanceScans(actor, classId): Promise<Result<AttendanceScan[]>>`. Muat riwayat scan satu kelas.

```ts
type AttendanceScan = {
  id: UUID;
  classId: UUID;
  fileName: string;
  fileSize: number;
  fileType: "application/pdf" | "image/jpeg" | "image/png";
  uploadedBy: UUID | null;
  createdAt: string;
};
```

Kembalikan seluruh entri kelas berurutan `createdAt DESC, id DESC`. Kelas tanpa scan memberi `[]`. `NOT_FOUND` bila kelas tidak ada. Riwayat kelas lain tidak pernah ikut terbaca.

## 10.2 uploadAttendanceScan

**Route** `POST /api/classes/{classId}/attendance-scans` dengan `multipart/form-data` berisi tepat satu kolom `file`. Route ini satu-satunya entry point unggah scan.

| Aturan | Nilai |
| --- | --- |
| Format | PDF (`application/pdf`), JPG/JPEG (`image/jpeg`), PNG (`image/png`), isi berkas harus cocok dengan tanda tangan formatnya |
| Ukuran | 1 byte sampai 5.242.880 byte (5 MB) |
| Field | Hanya `file`; kolom lain ditolak |
| Origin | Wajib cocok dengan `APP_ORIGIN` |

Setiap unggahan valid menghasilkan entri riwayat baru dengan `objectKey` `attendance/<classId>/<scanId>` pada bucket privat. Respons sukses `201` dengan `{ "data": AttendanceScan }`.

| Status | Kode | Kondisi |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR` | Berkas kosong, format tidak didukung, isi tidak cocok, field salah, atau UUID tidak sah |
| `403` | `FORBIDDEN` | Origin tidak cocok |
| `404` | `NOT_FOUND` | Kelas tidak ditemukan |
| `413` | `VALIDATION_ERROR` | Ukuran melebihi 5 MB |
| `503` | `STORAGE_UNAVAILABLE` | Penyimpanan objek tidak tersedia |

## 10.3 openAttendanceScanPreview

**Route** `GET /api/classes/{classId}/attendance-scans/{scanId}/preview`. Tambahkan `?disposition=print` untuk aksi **Cetak**.

Membuka objek privat milik kelas tersebut sebagai respons `inline` dengan `Content-Type` berkas, `Content-Length`, `Cache-Control: no-store`, dan `X-Content-Type-Options: nosniff`. Scan yang bukan milik kelas pada path diperlakukan sebagai `NOT_FOUND`.

| Status | Kode | Kondisi |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR` | UUID kelas atau scan tidak sah |
| `404` | `NOT_FOUND` | Kelas atau scan tidak ditemukan |
| `503` | `STORAGE_UNAVAILABLE` | Objek tidak dapat dibuka |

**Pratinjau** menampilkan PDF pada kanvas PDF.js atau gambar pada elemen gambar dalam dialog. Menutup dialog mengembalikan fokus ke tombol pemicunya.

**Cetak** membuka halaman `GET /kelas/{classId}/dosen/cetak/{scanId}` pada tab baru. Halaman tersebut memverifikasi sesi, membaca scan milik kelas, merender seluruh halaman PDF atau gambar, lalu memanggil dialog cetak browser setelah render selesai. Parameter `?disposition=print` tetap diterima oleh route pratinjau untuk pemanggil lain, tetapi UI tidak memakainya.

## 10.4 getLecturerAttendance

**Signature** `getLecturerAttendance(actor, classId): Promise<Result<LecturerAttendance>>`.

```ts
type LecturerAttendanceRow = {
  lecturerId: UUID;
  name: string;
  nip: string;
  roles: ("PJMK" | "Pengampu")[];
  total: number | null;
};
type LecturerAttendance = { classId: UUID; rows: LecturerAttendanceRow[] };
```

Satu baris per dosen yang ditugaskan pada kelas. Peran PJMK dan pengampu digabung pada baris yang sama. `total` adalah `jumlah_hadir` tersimpan atau `null` bila belum dicatat. Urutan `nip ASC, id ASC`. Kelas tanpa dosen memberi `rows: []`; kelas yang tidak ada memberi `NOT_FOUND`.

## 10.5 saveLecturerAttendance

**Signature** `saveLecturerAttendance(actor, classId, entries): Promise<Result<{ savedCount }>>`. Simpan **Jumlah kehadiran dosen** dari satu tombol.

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `classId` | UUID | Ya | Dari kelas yang dibuka |
| `entries` | array | Ya | Minimal satu elemen; setiap dosen muncul sekali |
| `entries[].lecturerId` | UUID | Ya | Dosen yang ditugaskan pada kelas |
| `entries[].total` | integer 0 sampai 2.147.483.647 atau `null` | Ya | `null` untuk kolom kosong; `0` dan bilangan bulat di atas 16 diterima selama berada pada rentang |

1. Validasi skema: bilangan bulat, tidak negatif, tanpa pecahan, tanpa duplikasi.
2. Pastikan setiap dosen masih ditugaskan pada kelas tersebut.
3. Upsert `kehadiran_dosen` per pasangan kelas dan dosen, catat Administrator dan waktu perubahan, lalu segarkan tab Dosen. Penyimpanan tidak memerlukan scan.

| Kode | Kondisi |
| --- | --- |
| `VALIDATION_ERROR` | Total negatif, pecahan, atau di atas 2.147.483.647; duplikasi; UUID tidak sah |
| `INVALID_LECTURER` | Dosen tidak ditugaskan pada kelas |
| `NOT_FOUND` | Kelas tidak ditemukan |

Rekap dan riwayat selalu dibatasi per kelas. [Model Kehadiran Dosen §6.7](../technical-specs/06-data-model.md#67-kehadiran-dosen) · [AC-UI-001.13](../task-breakdown/sprint-6.md#ac-ui-00113--status-nilai-dan-kehadiran-mengikuti-prototipe)
