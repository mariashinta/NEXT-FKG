# 07. Arsip

Semua operasi memerlukan `actor: Administrator`. Kontrak sukses pada port modul adalah `Promise<T>`. Entry point Next.js memetakan kegagalan domain ke hasil UI atau HTTP sesuai [Konvensi](01-conventions.md). UI global membaca rekap. Unggah, pratinjau, dan hapus berawal dari tab Arsip Digital dalam detail kelas. Server Components membaca daftar dan rekap, Server Actions menangani hapus, dan Route Handlers menangani unggah, pratinjau, serta ekspor. [Konvensi](01-conventions.md) · [Definisi Modul §5.7](../technical-specs/05-module-definitions.md#57-arsip) · [Arsip §12](../technical-specs/12-archive-storage.md)

## 7.1 Tipe bersama

```ts
type ArchiveKind = "dhk" | "dhun";
type ArchiveScope = { semesterId?: UUID; programId?: UUID };
type ArchiveEntry = {
  id: UUID;
  classId: UUID;
  kind: ArchiveKind;
  fileName: string;
  fileSize: number;
  fileType: "application/pdf" | "image/jpeg" | "image/png";
  uploadedBy: UUID | null;
  createdAt: DateTime;
};
type ArchiveMutation =
  | { status: "completed"; archiveId: UUID }
  | { status: "pending"; requestId: UUID }
  | { status: "failed"; code: string; message: string };
type ArchiveStatus = "menunggu" | "sudah_unggah";
type ArchiveClassStatus = { dhk: ArchiveStatus; dhun: ArchiveStatus };
type ArchiveSummaryRow = {
  classId: UUID;
  className: string;
  semester: ClassContext["semester"];
  program: ClassContext["program"];
  course: ClassContext["course"];
  dhk: ArchiveStatus;
  dhun: ArchiveStatus;
  completedKinds: 0 | 1 | 2;
  lastChangedAt: DateTime | null;
};
type ArchiveCompleteness = {
  classCount: number;
  dhkUploaded: number;
  dhunUploaded: number;
  completeClassCount: number;
};
type ArchiveWorkspaceSummary = {
  rows: ArchiveSummaryRow[];
  completeness: ArchiveCompleteness;
};
type PrivateFile = {
  stream: ReadableStream<Uint8Array>;
  size: number;
  contentType: ArchiveEntry["fileType"];
  fileName: string;
};
```

Status bisnis `menunggu` tampil sebagai **Menunggu**, dan `sudah_unggah` sebagai **Sudah Unggah**. Setiap kelas menyumbang dua jenis wajib. UI menampilkan `completedKinds` sebagai 0/2, 1/2, atau 2/2. Kelas tanpa mutasi berhasil memiliki `lastChangedAt: null`. Tautan **Lihat riwayat** dibentuk dengan `classId`. Metadata dan key objek privat hanya dibaca di server. [Model Arsip §6.6](../technical-specs/06-data-model.md#66-arsip) · [Ringkasan Arsip §12.5](../technical-specs/12-archive-storage.md#125-ringkasan-kinerja-dan-akses)

## 7.2 upload

**Signature** `upload(actor, { classId, kind, requestId, file }) → ArchiveMutation`. Handler `POST /api/classes/{classId}/archives` mengunggah versi baru DHK atau DHUN, termasuk dari aksi **Edit** pada entri terdahulu.

| Lokasi    | Field       | Tipe          | Wajib | Aturan                                                                           |
| --------- | ----------- | ------------- | ----- | -------------------------------------------------------------------------------- |
| Path      | `classId`   | UUID          | Ya    | Kelas sasaran                                                                    |
| Multipart | `kind`      | `ArchiveKind` | Ya    | `dhk` atau `dhun`                                                                |
| Multipart | `requestId` | UUID          | Ya    | Dibuat pemanggil. Pakai ulang bersama input yang sama saat hasil belum diketahui |
| Multipart | `file`      | File          | Ya    | Satu PDF, JPEG, atau PNG, 1–5.242.880 byte                                       |

1. Periksa akses, kelas, ukuran, ekstensi, MIME, dan tanda tangan isi. Sanitasi nama.
2. Cari atau catat jurnal dengan ID operasi, kelas, pelaku, jenis dan fingerprint yang sama. Simpan jurnal sebelum I/O. Serialisasi kerja per ID.
3. Simpan objek. Setelah penyimpanan terkonfirmasi, komit entri baru, waktu perubahan, dan hasil operasi dalam satu transaksi. Riwayat terdahulu tetap tersedia.
4. Jika hasil ambigu, pertahankan jurnal `pending` dan lanjutkan rekonsiliasi. Pelaku dapat membaca hasil melalui §7.4 atau mengirim ulang file yang sama dengan ID yang sama. Jika gagal definitif, rekam hasil terminal dan pertahankan keadaan bisnis sebelumnya. [Alur unggah §12.4.1](../technical-specs/12-archive-storage.md#1241-alur-unggah)

HTTP `201` mengembalikan `{"data":{"status":"completed","archiveId":"41dac6cf-67c1-40c4-9ba6-1aeaf00acfe0"}}`. Percobaan ulang yang cocok setelah sukses mengembalikan ID arsip yang sama. HTTP `202` mengembalikan `{"data":{"status":"pending","requestId":"5b89a0c1-65d3-4c30-9eb2-9d9927d7db33"}}`. Hasil `failed` dipetakan ke envelope error HTTP.

| Kode                    | Status HTTP | Kondisi                                                                                                                                 |
| ----------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `VALIDATION_ERROR`      | `400`       | Input atau berkas kosong, UUID/jenis salah                                                                                              |
| `NOT_FOUND`             | `404`       | Kelas tidak ada                                                                                                                         |
| `REQUEST_ID_CONFLICT`   | `409`       | ID sudah dipakai oleh pelaku, target, jenis operasi, atau fingerprint yang berbeda                                                      |
| `FILE_TOO_LARGE`        | `413`       | Berkas melebihi batas                                                                                                                   |
| `UNSUPPORTED_FILE_TYPE` | `415`       | Ekstensi, MIME atau signature isi tidak sesuai. Pesan memuat format dan batas ukuran                                                    |
| `STORAGE_UNAVAILABLE`   | `503`       | Kegagalan penyimpanan definitif. ID terminal memberi hasil yang sama. Mulai operasi baru dengan ID baru jika pengguna memilih coba lagi |

[AC-AR-001.01–04 · AC-AR-002.01–04 · AC-AR-003.02,.04 · AC-AR-004.03](../business/acceptance-criteria.md#sprint-4-pengarsipan--pelacakan-berkas)

## 7.3 remove

**Signature** `remove(actor, { classId, archiveId, requestId }) → ArchiveMutation`. Server Action dipanggil setelah Administrator mengonfirmasi **Hapus** untuk satu entri.

| Field       | Tipe | Wajib | Aturan                                                                               |
| ----------- | ---- | ----- | ------------------------------------------------------------------------------------ |
| `classId`   | UUID | Ya    | Kelas dari detail                                                                    |
| `archiveId` | UUID | Ya    | Entri yang dipilih, dalam kelas itu                                                  |
| `requestId` | UUID | Ya    | ID buatan pemanggil. Gunakan kembali untuk sasaran sama ketika hasil belum diketahui |

Periksa jurnal permintaan yang cocok sebelum memeriksa apakah entri masih ada, sehingga ulang sukses bekerja setelah penghapusan entri. Validasi target, catat maksimal satu hapus aktif untuk entri, lalu hapus objek. Setelah penghapusan atau ketiadaan objek terkonfirmasi, komit penghapusan metadata, waktu perubahan, dan hasil jurnal. Saat hasil ambigu, pertahankan metadata dan kembalikan `pending`. Setelah gagal definitif dengan objek masih ada, tampilkan hasil `failed` dan pulihkan akses pratinjau. Status jenis kembali **Menunggu** setelah entri terakhir terkonfirmasi terhapus.

Contoh hasil setelah commit `{ status: "completed", archiveId: "41dac6cf-67c1-40c4-9ba6-1aeaf00acfe0" }`. Jika tertunda, hasil `{ status: "pending", requestId }` dipakai untuk memeriksa operasi seperti §7.4.

| Kode                  | Kondisi                                                                                      |
| --------------------- | -------------------------------------------------------------------------------------------- |
| `NOT_FOUND`           | Kelas atau entri tidak ditemukan pada cakupan                                                |
| `REQUEST_ID_CONFLICT` | ID dipakai ulang dengan pelaku, operasi, atau sasaran yang berbeda                           |
| `CONFLICT`            | ID berbeda mencoba menghapus entri yang sudah memiliki hapus aktif                           |
| `STORAGE_UNAVAILABLE` | Hasil `failed` ketika kegagalan penyimpanan sudah dipastikan. Percobaan baru memakai ID baru |

[AC-AR-004.01,.04 · AC-AR-003.04](../business/acceptance-criteria.md#sprint-4-pengarsipan--pelacakan-berkas) · [Alur hapus §12.4.2](../technical-specs/12-archive-storage.md#1242-alur-hapus-dan-pratinjau)

## 7.4 getOperation

**Signature** `getOperation(actor, classId, requestId) → ArchiveMutation`. Memeriksa ulang hasil unggah atau hapus dari tab Arsip Digital saat ada operasi tertunda. Verifikasi tetap di server saat tampilan diperbarui.

| Field       | Tipe | Wajib | Aturan                          |
| ----------- | ---- | ----- | ------------------------------- |
| `classId`   | UUID | Ya    | Cakupan kelas                   |
| `requestId` | UUID | Ya    | ID unggah atau hapus sebelumnya |

Cocokkan kelas dan pelaku, lalu baca jurnal tanpa mengulang efek penyimpanan. Petakan `succeeded` ke `completed`, dan pertahankan `pending` atau `failed` sesuai status tersimpan. Contoh hasil `{ status: "pending", requestId: "5b89a0c1-65d3-4c30-9eb2-9d9927d7db33" }`. Status terminal dapat dibaca lagi setelah restart.

| Kode                                             | Kondisi                                                       |
| ------------------------------------------------ | ------------------------------------------------------------- |
| `NOT_FOUND`                                      | Jurnal tidak ada atau di luar kelas dan pelaku yang diizinkan |
| Kode dari jurnal, misalnya `STORAGE_UNAVAILABLE` | Hasil terminal `failed`, beserta pesan pemulihan              |

[AC-AR-001.03 · AC-AR-004.04](../business/acceptance-criteria.md#sprint-4-pengarsipan--pelacakan-berkas) · [Mesin status §12.4.3](../technical-specs/12-archive-storage.md#1243-mesin-status-dan-rekonsiliasi)

## 7.5 listHistory

**Signature** `listHistory(actor, classId) → ArchiveEntry[]`. Muat riwayat kelas yang dipilih. Input wajib `classId: UUID`. Baca entri yang dipublikasikan dan masih tersimpan dalam kelas, urut `createdAt DESC, id DESC`. Entri hapus tertunda masih tampak sampai penghapusan dikomit. Contoh data untuk kelas tanpa unggahan `[]`. Kembalikan `NOT_FOUND` jika kelas tidak ada. [AC-AR-003.05 · AC-AR-004.01,.03–04](../business/acceptance-criteria.md#sprint-4-pengarsipan--pelacakan-berkas)

## 7.6 openPreview

**Signature** `openPreview(actor, classId, archiveId) → PrivateFile`. Handler `GET /api/classes/{classId}/archives/{archiveId}/preview` melayani **Pratinjau** pada entri. Kedua parameter path bertipe UUID dan wajib.

Verifikasi kelas, kepemilikan entri, dan status hapus sebelum membuka stream dari bucket privat. Sajikan file yang telah tervalidasi dari origin aplikasi. Contoh HTTP `200` untuk PDF mengirim `Content-Type: application/pdf`, `Content-Length: 145200`, `Content-Disposition: inline; filename="DHK_Kelas.pdf"`, serta header privat pada [§1.2](01-conventions.md#12-input-hasil-dan-sesi).

| Kode                     | Status HTTP | Kondisi                                               |
| ------------------------ | ----------- | ----------------------------------------------------- |
| `NOT_FOUND`              | `404`       | Kelas atau entri tidak ditemukan pada cakupan         |
| `ARCHIVE_DELETE_PENDING` | `409`       | Penghapusan entri masih diperiksa                     |
| `STORAGE_UNAVAILABLE`    | `503`       | Objek tidak dapat dibuka. Tampilkan pilihan coba lagi |

[AC-AR-004.01–02,.04](../business/acceptance-criteria.md#us-ar-004-pengelolaan-dan-edit-arsip-digital-administrator-akademik-fkg) · [Alur pratinjau §12.4.2](../technical-specs/12-archive-storage.md#1242-alur-hapus-dan-pratinjau)

## 7.7 listArchiveSummary

**Signature** `listArchiveSummary(actor, scope: ArchiveScope) → ArchiveSummaryRow[]`. Memuat baris Arsip global dan rincian Rekap Arsip. `scope` wajib, `semesterId` dan `programId` opsional, dan `{}` mencakup semua kelas. Terapkan kedua filter jika terisi.

Dari satu snapshot, baca kelas dan relasi, turunkan status dari keberadaan entri per jenis, dan baca waktu perubahan terakhir. Urutkan menurut tahun mulai Semester DESC, Ganjil sebelum Genap, Nama Kelas ASC, dan ID kelas ASC. Contoh status satu baris `dhk: "sudah_unggah", dhun: "menunggu", completedKinds: 1` pada DTO §7.1. Cakupan tanpa data memberi `[]`. Kode kesalahan bersama berlaku untuk filter yang tidak valid atau pembacaan gagal. [AC-AR-003.01–04 · AC-AR-005.01–03,.05](../business/acceptance-criteria.md#sprint-4-pengarsipan--pelacakan-berkas)

## 7.8 getCompleteness

**Signature** `getCompleteness(actor, scope: ArchiveScope) → ArchiveCompleteness`. Menyediakan agregat untuk Rekap Arsip dan Dasbor. Input memakai aturan §7.7. Hitung kelas, kelas dengan DHK, kelas dengan DHUN, dan kelas dengan kedua jenis dari status pada snapshot yang sama. Hitung setiap jenis sekali per kelas walaupun riwayat berisi beberapa unggahan.

Contoh hasil `{ classCount: 3, dhkUploaded: 2, dhunUploaded: 1, completeClassCount: 1 }`. Untuk cakupan kosong, semua hitungan nol. Kode kesalahan mengikuti [konvensi](01-conventions.md#14-status-http-dan-kode-bersama). [AC-AR-005.01–03,.05](../business/acceptance-criteria.md#us-ar-005-rekapitulasi-kelengkapan-arsip-administrator-akademik-fkg) · [AC-DASH-001.01–02](../business/acceptance-criteria.md#us-dash-001-ringkasan-operasional-administrator-akademik-fkg)

## 7.9 exportArchiveSummary

**Signature** `exportArchiveSummary(actor, scope: ArchiveScope, view?: ArchiveViewFilters) → Download`. Handler `GET /api/archive/summary/export` melayani **Ekspor Rekap**. Query `semesterId: UUID` dan `programId: UUID` opsional dan memakai cakupan §7.7. Query tampilan opsional `search` (maksimal 120 karakter, mencocokkan nama kelas serta kode/nama mata kuliah) dan `status` (`complete | incomplete | uploaded | dhk-uploaded | dhk-pending | dhun-uploaded | dhun-pending`) menyaring hasil yang sama dengan tabel Arsip global.

Proyeksikan baris dalam urutan §7.7 dari satu snapshot yang baru. Petakan jumlah jenis menjadi 0%, 50%, atau 100%. Lindungi isi sel dari interpretasi rumus dan lakukan escaping CSV. Contoh HTTP `200` mengirim CSV UTF-8 dan `Content-Disposition: attachment; filename="rekap-arsip.csv"`. Ketika cakupan kosong, body berisi header berikut.

```csv
Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan
```

| Kode                     | Status HTTP | Kondisi                 |
| ------------------------ | ----------- | ----------------------- |
| `VALIDATION_ERROR`       | `400`       | UUID filter tidak valid, pencarian melebihi 120 karakter setelah trim, status tidak dikenal, atau parameter filter berulang |
| `INTERNAL_ERROR`         | `500`       | Pembentukan CSV gagal   |
| `DEPENDENCY_UNAVAILABLE` | `503`       | Snapshot tidak tersedia |

[AC-AR-005.01–05](../business/acceptance-criteria.md#us-ar-005-rekapitulasi-kelengkapan-arsip-administrator-akademik-fkg) · [Ringkasan Arsip §12.5](../technical-specs/12-archive-storage.md#125-ringkasan-kinerja-dan-akses) · [SEC-12](../technical-specs/07-security.md#71-peta-ancaman-dan-kontrol)

## 7.10 getWorkspaceSummary

**Signature** `getWorkspaceSummary(actor, scope: ArchiveScope) → Promise<Result<ArchiveWorkspaceSummary>>`. Memuat baris tabel dan kartu kelengkapan untuk Workspace `/arsip/verifikasi` dalam satu panggilan, dengan `ArchiveWorkspaceSummary` sebagai payload sukses. Input `scope` wajib, `semesterId` dan `programId` opsional, dan `{}` mencakup semua kelas sesuai aturan cakupan §7.7.

Server wajib membaca baris `rows` dan menghitung `completeness` dari satu snapshot transaksi baca-saja (`REPEATABLE READ`) yang sama agar kartu kelengkapan dan tabel tidak pernah menampilkan hasil dari snapshot berbeda saat mutasi arsip berlangsung bersamaan. Hasil mengembalikan `{ rows: ArchiveSummaryRow[], completeness: ArchiveCompleteness }` menggunakan urutan §7.7 dan hitungan §7.8; cakupan tanpa data mengembalikan `{ rows: [], completeness: { classCount: 0, dhkUploaded: 0, dhunUploaded: 0, completeClassCount: 0 } }`. Kode kesalahan mengikuti [konvensi](01-conventions.md#14-status-http-dan-kode-bersama) (`VALIDATION_ERROR` 400 untuk filter tidak valid, `DEPENDENCY_UNAVAILABLE` 503 bila snapshot gagal dibaca). [AC-AR-003.01–04 · AC-AR-005.01–03,.05](../business/acceptance-criteria.md#us-ar-005-rekapitulasi-kelengkapan-arsip-administrator-akademik-fkg) · [Ringkasan Arsip §12.5](../technical-specs/12-archive-storage.md#125-ringkasan-kinerja-dan-akses)

## 7.11 getClassStatus

**Signature** `getClassStatus(actor, classId: UUID) → Promise<Result<ArchiveClassStatus>>`. Membaca status DHK dan DHUN untuk satu kelas tanpa memuat riwayatnya.

Dari satu snapshot, periksa keberadaan entri per jenis dengan ekspresi yang sama seperti [ringkasan arsip](#77-listarchivesummary). Hasil hanya memuat dua flag, sehingga panjang riwayat tidak memengaruhi besar data. Contoh hasil `{ dhk: "sudah_unggah", dhun: "menunggu" }` untuk kelas dengan satu berkas DHK. Kembalikan `NOT_FOUND` jika kelas tidak ada dan `VALIDATION_ERROR` untuk UUID yang tidak sah. [AC-UI-001.08](../task-breakdown/sprint-6.md) · [Model Arsip §6.6](../technical-specs/06-data-model.md#66-arsip)
