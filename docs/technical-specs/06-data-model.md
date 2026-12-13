# 06. Model Data

## 6.1 Konvensi dan relasi

Tabel domain berada di skema privat `academic`. ID menggunakan UUID. Kolom waktu bertipe `timestamptz`, disimpan dengan waktu absolut, dan ditampilkan menurut zona waktu aplikasi. `updated_at` diperbarui dalam transaksi perubahan. Tabel berikut memakai kolom dasar kecuali jika disebutkan lain. FK akademik memakai `ON DELETE RESTRICT`. Relasi opsional ke pelaku yang dicatat memakai `ON DELETE SET NULL`. Nilai string wajib dibersihkan dan ditolak jika kosong. Tanda `∅` berarti kolom wajib diisi tanpa default.

| Kolom dasar | Tipe | Null | Default | Kunci | Contoh |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | Tidak | `gen_random_uuid()` | PK | `1b703f65-a677-44b7-bce5-3c6f3e3b585c` |
| `created_at` | timestamptz | Tidak | `now()` | | `2026-11-22T02:00:00Z` |
| `updated_at` | timestamptz | Tidak | `now()` | | `2026-11-22T02:10:00Z` |

```mermaid
erDiagram
  AUTH_USERS ||--o| PROFILES : has
  PROGRAM_STUDI ||--o{ MATA_KULIAH : offers
  PROGRAM_STUDI ||--o{ MAHASISWA : enrolls
  PROGRAM_STUDI ||--o{ KELAS : groups
  TAHUN_AJARAN ||--o{ KELAS : schedules
  MATA_KULIAH ||--o{ KELAS : teaches
  KELAS ||--o{ KELAS_MAHASISWA : lists
  MAHASISWA ||--o{ KELAS_MAHASISWA : participates
  KELAS ||--o{ KELAS_DOSEN : assigns
  DOSEN ||--o{ KELAS_DOSEN : teaches
  KELAS_MAHASISWA ||--o| NILAI : receives
  KELAS ||--o{ ARSIP_DOKUMEN : archives
  KELAS ||--o{ ARSIP_OPERASI : journals
  KELAS ||--o| ARSIP_RINGKASAN_KELAS : summarizes
  PROFILES o|--o{ NILAI : records
  PROFILES o|--o{ ARSIP_DOKUMEN : uploads
  PROFILES o|--o{ ARSIP_OPERASI : requests
```

## 6.2 Identitas

### 6.2.1 `profiles` · Administrator Akademik FKG

| Kolom | Tipe | Null | Default | Kunci | Contoh dan aturan |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | Tidak | ∅ | PK, FK `auth.users.id` | ID pengguna Auth. Cascade saat akun dihapus |
| `full_name` | varchar(255) | Tidak | ∅ | | `Admin Akademik` |
| `role` | text | Tidak | ∅ | CHECK | `admin` |

Email identitas berasal dari Auth. Profil admin dibuat secara eksplisit lewat provisioning lokal. Lihat [otorisasi](09-authentication-and-authorization.md). Rujukan AC-AUTH-001.01–04 dan AC-UMUM.01.

## 6.3 Data Master

### 6.3.1 `program_studi` · Program Studi

| Kolom | Tipe | Null | Default | Kunci | Contoh dan aturan |
| --- | --- | --- | --- | --- | --- |
| `kode` | varchar(50) | Tidak | ∅ | UNIQUE | `S2-MIKG` |
| `nama` | varchar(255) | Tidak | ∅ | | `Magister Ilmu Kedokteran Gigi` |
| `jenjang` | enum `jenjang_prodi` | Tidak | ∅ | | `PPDGS`, `S2`, `S3` |
| `kapasitas_default` | integer | Tidak | ∅ | CHECK > 0 | `30` |

Rujukan AC-MD-001.01–04 dan AC-KL-001.01.

### 6.3.2 `tahun_ajaran` · Semester

| Kolom | Tipe | Null | Default | Kunci | Contoh dan aturan |
| --- | --- | --- | --- | --- | --- |
| `tahun_mulai` | integer | Tidak | ∅ | UNIQUE bersama tahun selesai dan semester | `2026` |
| `tahun_selesai` | integer | Tidak | ∅ | CHECK | `2027`, tahun mulai + 1 |
| `semester` | enum `semester_tipe` | Tidak | ∅ | | `Ganjil`, `Genap` |
| `is_active` | boolean | Tidak | false | | `true` |

Status **Tidak Aktif** atau **Aktif** dipilih saat pembuatan. Banyak semester dapat aktif bersamaan. Rujukan AC-MD-002.01–04 dan US-KL-001.

### 6.3.3 `mata_kuliah` · Mata Kuliah

| Kolom | Tipe | Null | Default | Kunci | Contoh dan aturan |
| --- | --- | --- | --- | --- | --- |
| `kode` | varchar(50) | Tidak | ∅ | UNIQUE | `IKG601` |
| `nama` | varchar(255) | Tidak | ∅ | | `Metodologi Penelitian` |
| `program_studi_id` | uuid | Tidak | ∅ | FK Program Studi | Prodi pemilik |

Rujukan AC-MD-003.01–04 dan AC-KL-001.01.

### 6.3.4 `mahasiswa` · Mahasiswa

| Kolom | Tipe | Null | Default | Kunci | Contoh dan aturan |
| --- | --- | --- | --- | --- | --- |
| `nim` | varchar(20) | Tidak | ∅ | UNIQUE | `042111001`, teks alfanumerik 8–20 |
| `nama` | varchar(255) | Tidak | ∅ | | `Sarah Amanda` |
| `angkatan` | integer | Tidak | ∅ | | `2026`, validasi sesuai templat |
| `program_studi_id` | uuid | Tidak | ∅ | FK Program Studi | Prodi mahasiswa |
| `status` | enum `status_mahasiswa` | Tidak | `aktif` | | `aktif`, `cuti`, `lulus`, `mengundurkan_diri` |
| `email` | varchar(255) | Ya | NULL | | `mahasiswa@example.test` |
| `no_telepon` | varchar(25) | Ya | NULL | | `081234567890` |

Penghapusan diblokir selama riwayat keanggotaan kelas masih merujuk mahasiswa. Status administratif mahasiswa berdiri sendiri dari keanggotaan kelas. Rujukan AC-MD-004.01–04, AC-MD-005.01–05, dan US-KL-002.

### 6.3.5 `dosen` · Dosen

| Kolom | Tipe | Null | Default | Kunci | Contoh dan aturan |
| --- | --- | --- | --- | --- | --- |
| `nip` | varchar(30) | Tidak | ∅ | UNIQUE | `197805122003121002`, teks alfanumerik 8–30 |
| `nama` | varchar(255) | Tidak | ∅ | | `Ahmad Fauzi` |
| `departemen` | varchar(255) | Tidak | ∅ | | `Konservasi Gigi` |
| `is_active` | boolean | Tidak | true | | `true` |

Status dosen mengikuti Aktivasi di tabel transisi. Penugasan tersimpan tetap dapat dibaca setelah status dosen berubah. Penghapusan diblokir selama ada penugasan. Rujukan AC-MD-006.01–04, AC-MD-007.01–04, dan AC-KL-003.01–04.

## 6.4 Kelas

### 6.4.1 `kelas` · Nama Kelas

| Kolom | Tipe | Null | Default | Kunci | Contoh dan aturan |
| --- | --- | --- | --- | --- | --- |
| `mata_kuliah_id` | uuid | Tidak | ∅ | FK Mata Kuliah | Mata kuliah kelas |
| `tahun_ajaran_id` | uuid | Tidak | ∅ | FK Semester | Semester aktif yang dipilih ketika membuat kelas |
| `program_studi_id` | uuid | Tidak | ∅ | FK Program Studi | Prodi kelas sesuai mata kuliah |
| `tahun_angkatan` | integer | Tidak | ∅ | | `2026`, tahun empat digit |
| `nama_kelas` | varchar(100) | Tidak | ∅ | | `S2 - MIKG - 2026`, hasil pembentukan di server |
| `roster_version` | integer | Tidak | 0 | CHECK ≥ 0 | `2`, bertambah saat roster berubah |

Pembentukan nama membuang prefiks jenjang yang sama di awal kode master, misalnya `S2-`, lalu menyusun jenjang, kode prodi, dan tahun angkatan. Nama dapat sama untuk mata kuliah atau semester berbeda. Modul Kelas memvalidasi relasi dalam transaksi. Jika prodi suatu mata kuliah diperbaiki, perubahan yang akan memutus kesesuaian kelas yang sudah merujuk mata kuliah ditolak sebagai `MASTER_IN_USE`. Referensi kelas ke semester tetap sah setelah semester dinonaktifkan. Rujukan AC-KL-001.01–04 dan AC-KL-004.01–04.

### 6.4.2 `kelas_mahasiswa` · Peserta Kelas

| Kolom | Tipe | Null | Default | Kunci | Contoh dan aturan |
| --- | --- | --- | --- | --- | --- |
| `kelas_id` | uuid | Tidak | ∅ | FK Kelas, UNIQUE dengan mahasiswa | Kelas |
| `mahasiswa_id` | uuid | Tidak | ∅ | FK Mahasiswa | Mahasiswa |
| `is_active` | boolean | Tidak | true | | `false` setelah dikeluarkan |

Satu pasangan dipertahankan sepanjang riwayat kelas. Tambah kembali mengaktifkan pasangan tersebut. Rujukan AC-KL-002.01–04, AC-MD-004.04, dan keputusan retensi nilai.

### 6.4.3 `kelas_dosen` · Penugasan Dosen

| Kolom | Tipe | Null | Default | Kunci | Contoh dan aturan |
| --- | --- | --- | --- | --- | --- |
| `kelas_id` | uuid | Tidak | ∅ | FK Kelas, UNIQUE dengan dosen dan peran | Kelas |
| `dosen_id` | uuid | Tidak | ∅ | FK Dosen | Dosen |
| `peran` | enum `peran_dosen_kelas` | Tidak | ∅ | UNIQUE parsial `kelas_id` ketika `pjmk` | `pjmk`, `pengampu` |

Penggantian PJMK dan penghapusan penugasan terjadi dalam transaksi. Pemilihan dosen baru memakai data dosen aktif. Rujukan AC-KL-003.01–04.

## 6.5 Nilai

### 6.5.1 `nilai` · Input Nilai

| Kolom | Tipe | Null | Default | Kunci | Contoh dan aturan |
| --- | --- | --- | --- | --- | --- |
| `kelas_id` | uuid | Tidak | ∅ | PK gabungan dan FK ke `kelas_mahasiswa` | Pasangan menunjuk roster kelas |
| `mahasiswa_id` | uuid | Tidak | ∅ | PK gabungan dan FK ke `kelas_mahasiswa` | Mahasiswa peserta terdaftar |
| `metode_input` | enum `metode_nilai` | Tidak | ∅ | CHECK lintas kolom | `angka` atau `huruf` |
| `nilai_angka` | numeric(5,2) | Ya | NULL | CHECK 0–100 | `84.50` ketika metode angka, NULL ketika huruf |
| `nilai_huruf` | enum `nilai_huruf` | Tidak | ∅ | CHECK lintas kolom | `B+`, mengikuti konversi jika metode angka |
| `input_by` | uuid | Ya | NULL | FK Profil | Administrator terakhir menyimpan |
| `revision` | integer | Tidak | 1 | CHECK > 0 | `3`, bertambah setiap edit |

Entri nilai hanya ada setelah nilai pertama disimpan. Entri tetap ada ketika roster nonaktif dan terlihat kembali ketika diaktifkan. Simpan nilai dan perubahan roster mengambil lock baris Kelas terlebih dahulu agar versi roster dan nilai diperiksa dalam lock yang sama. Pembacaan lembar memakai join roster aktif dan nilai pada snapshot konsisten. Rujukan AC-OP-003.01–07 dan AC-OP-004.02.

### 6.5.2 `nilai_status` · Status Nilai Mahasiswa

| Kolom | Tipe | Null | Default | Kunci | Contoh dan aturan |
| --- | --- | --- | --- | --- | --- |
| `kelas_id` | uuid | Tidak | ∅ | PK gabungan dan FK ke `kelas_mahasiswa` | Pasangan menunjuk roster kelas |
| `mahasiswa_id` | uuid | Tidak | ∅ | PK gabungan dan FK ke `kelas_mahasiswa` | Mahasiswa peserta terdaftar |
| `status` | enum `status_nilai` | Tidak | `belum_input` | | `belum_input`, `sementara`, atau `final` |
| `updated_by` | uuid | Ya | NULL | FK Profil | Administrator yang terakhir mengubah status |
| `updated_at` | timestamptz | Tidak | `now()` | | Waktu perubahan terakhir |

Status disimpan per baris mahasiswa dalam satu kelas dan tidak bergantung pada entri `nilai`. Baris yang belum pernah diubah dibaca sebagai `belum_input`. Status `final` tidak membatasi edit nilai. Menyimpan status hanya mengubah kolom status, `updated_by`, dan `updated_at`; nilai angka, nilai huruf, dan revisi tidak berubah. Ketiga status dapat dipilih kapan saja untuk peserta aktif. Rujukan AC-UI-001.13.

## 6.6 Arsip

### 6.6.1 `arsip_dokumen` · Riwayat Arsip

| Kolom | Tipe | Null | Default | Kunci | Contoh dan aturan |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | Tidak | `gen_random_uuid()` | PK | Identitas satu versi arsip |
| `kelas_id` | uuid | Tidak | ∅ | FK Kelas | Kelas pemilik |
| `jenis_dokumen` | enum `jenis_arsip` | Tidak | ∅ | | `dhk`, `dhun` |
| `object_key` | text | Tidak | ∅ | UNIQUE | `archive/<kelas-uuid>/<operasi-uuid>` |
| `file_name` | varchar(255) | Tidak | ∅ | | `DHK_Kelas.pdf`, nama asli disanitasi |
| `file_size` | integer | Tidak | ∅ | CHECK 1–5.242.880 | `145200` byte |
| `file_type` | text | Tidak | ∅ | CHECK | `application/pdf`, `image/jpeg`, `image/png` |
| `uploaded_by` | uuid | Ya | NULL | FK Profil | Administrator pengunggah |
| `created_at` | timestamptz | Tidak | `now()` | | Waktu publikasi entri |

`created_at` adalah waktu publikasi entri. Setiap unggahan punya entri sendiri. Hapus menghilangkan hanya entri terpilih. Rujukan AC-AR-001.01–04, AC-AR-002.01–04, dan AC-AR-004.01–04.

### 6.6.2 `arsip_operasi` · Catatan pemulihan internal

| Kolom | Tipe | Null | Default | Kunci | Contoh dan aturan |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | Tidak | ∅ | PK | ID permintaan yang sama pada percobaan ulang |
| `kelas_id` | uuid | Tidak | ∅ | FK Kelas | Kelas sasaran |
| `actor_id` | uuid | Ya | NULL | FK Profil | Administrator peminta |
| `operation` | enum `operasi_arsip` | Tidak | ∅ | | `upload`, `delete` |
| `archive_id` | uuid | Tidak | ∅ | | ID entri baru atau sasaran, bertahan setelah entri dihapus |
| `jenis_dokumen` | enum `jenis_arsip` | Tidak | ∅ | | `dhk` |
| `object_key` | text | Tidak | ∅ | | Key yang dipakai sepanjang pemulihan |
| `filename` | varchar(255) | Ya | NULL | | Wajib untuk unggah |
| `content_type` | text | Ya | NULL | | Wajib untuk unggah |
| `size_bytes` | integer | Ya | NULL | CHECK 1–5.242.880 | Wajib untuk unggah |
| `content_sha256` | char(64) | Ya | NULL | | Wajib untuk unggah |
| `state` | enum `status_operasi_arsip` | Tidak | `pending` | | `pending`, `succeeded`, `failed` |
| `last_error_code` | text | Ya | NULL | | `STORAGE_UNAVAILABLE` |
| `next_attempt_at` | timestamptz | Ya | NULL | | Waktu pemulihan berikutnya |
| `created_at` | timestamptz | Tidak | `now()` | | Waktu jurnal dibuat |
| `updated_at` | timestamptz | Tidak | `now()` | | Waktu jurnal terakhir diperbarui |

Maksimal satu operasi hapus `pending` per `archive_id` dengan indeks unik parsial. `archive_id` adalah identitas logis agar hasil idempoten tetap dapat ditemukan setelah penghapusan. Rujukan AC-AR-001.03, AC-AR-004.04, dan AC-UMUM.03. Transisi lengkap ada di [Arsip](12-archive-storage.md).

### 6.6.3 `arsip_ringkasan_kelas` · Pembaruan Terakhir

| Kolom | Tipe | Null | Default | Kunci | Contoh dan aturan |
| --- | --- | --- | --- | --- | --- |
| `kelas_id` | uuid | Tidak | ∅ | PK, FK Kelas | Identitas kelas |
| `last_changed_at` | timestamptz | Tidak | ∅ | | Waktu sukses unggah atau hapus terkini |

Tabel ini menggantikan kolom dasar dan ditulis dalam transaksi yang sama dengan riwayat. Pembaruan terakhir tersedia setelah unggahan terakhir dihapus. Status DHK/DHUN dihitung dengan `exists` pada riwayat yang masih tersimpan. Rujukan AC-AR-003.01–05, AC-AR-004.04, dan AC-AR-005.01–05.

## 6.7 Kehadiran Dosen

### 6.7.1 `kehadiran_dosen_scan` · Riwayat Scan Daftar Hadir

| Kolom | Tipe | Null | Default | Kunci | Contoh dan aturan |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | Tidak | `gen_random_uuid()` | PK | Identitas satu unggahan |
| `kelas_id` | uuid | Tidak | ∅ | FK Kelas | Kelas pemilik riwayat |
| `object_key` | text | Tidak | ∅ | UNIQUE | `attendance/<kelas-uuid>/<scan-uuid>` |
| `file_name` | varchar(255) | Tidak | ∅ | | `Daftar_Hadir_Dosen.pdf`, nama asli disanitasi |
| `file_size` | integer | Tidak | ∅ | CHECK 1–5.242.880 | `145200` byte |
| `file_type` | text | Tidak | ∅ | CHECK | `application/pdf`, `image/jpeg`, `image/png` |
| `uploaded_by` | uuid | Ya | NULL | FK Profil | Administrator pengunggah |
| `created_at` | timestamptz | Tidak | `now()` | | Waktu unggah |

Setiap unggahan valid menambah satu entri pada riwayat kelas dan tidak menggantikan entri sebelumnya. Objek disimpan privat di bucket yang sama dengan Arsip. Riwayat dibaca berurutan `created_at DESC, id DESC` dan hanya memuat kelas yang diminta. Rujukan AC-UI-001.13.

### 6.7.2 `kehadiran_dosen` · Jumlah Kehadiran Dosen

| Kolom | Tipe | Null | Default | Kunci | Contoh dan aturan |
| --- | --- | --- | --- | --- | --- |
| `kelas_id` | uuid | Tidak | ∅ | PK gabungan | Kelas pemilik rekap |
| `dosen_id` | uuid | Tidak | ∅ | PK gabungan dan FK Dosen | Dosen yang ditugaskan pada kelas |
| `jumlah_hadir` | integer | Ya | NULL | CHECK ≥ 0 | `0`, `17`, atau NULL bila belum dicatat |
| `updated_by` | uuid | Ya | NULL | FK Profil | Administrator yang terakhir menyimpan |
| `updated_at` | timestamptz | Tidak | `now()` | | Waktu penyimpanan terakhir |

Satu baris disimpan per pasangan kelas dan dosen. Dosen dengan peran PJMK dan pengampu tetap satu baris; peran dibaca dari `kelas_dosen`. Kolom kosong berarti belum dicatat dan disimpan sebagai NULL, berbeda dari nilai 0. Bilangan bulat 0 sampai 2.147.483.647 diterima. Angka negatif, pecahan, dan nilai di atas batas integer PostgreSQL ditolak sebelum penyimpanan. Jumlah dapat disimpan meskipun belum ada scan. Rujukan AC-UI-001.13.

## 6.8 Status, transisi, dan indeks

| Entitas | Dari | Ke | Pelaku | Syarat dan efek |
| --- | --- | --- | --- | --- |
| Semester | Tidak Aktif | Aktif | Administrator | Semester ada. Menjadi pilihan kelas baru |
| Semester | Aktif | Tidak Aktif | Administrator | Semester ada. Kelas yang sudah ada tetap terkait |
| Dosen | Aktif | Tidak Aktif | Administrator | Dosen ada. Pilihan penugasan baru diperbarui |
| Dosen | Tidak Aktif | Aktif | Administrator | Dosen ada. Tersedia untuk penugasan baru |
| Mahasiswa | Salah satu status yang sah | Status lain yang sah | Administrator | Mahasiswa ada. Perbarui status administratif |
| Peserta | Belum terdaftar | Aktif | Administrator | Mahasiswa ada di master. Buat keanggotaan |
| Peserta | Aktif | Dikeluarkan | Administrator | Keanggotaan aktif. Nonaktifkan dan naikkan versi roster |
| Peserta | Dikeluarkan | Aktif | Administrator | Keanggotaan kelas yang sama masih ada. Aktifkan dan naikkan versi roster |
| Nilai | Belum ada | Tersimpan | Administrator | Peserta aktif, revisi kosong, input valid |
| Nilai | Tersimpan | Tersimpan | Administrator | Peserta aktif, revisi cocok, perubahan valid |
| Status arsip per jenis | Menunggu | Sudah Unggah | Sistem | Unggahan pertama dipublikasikan |
| Status arsip per jenis | Sudah Unggah | Sudah Unggah | Sistem | Unggahan baru atau penghapusan menyisakan minimal satu entri |
| Status arsip per jenis | Sudah Unggah | Menunggu | Sistem | Entri terakhir terkonfirmasi terhapus |

Permintaan menetapkan status yang sama untuk Semester, Dosen, dan Mahasiswa boleh menjadi no-op. Perubahan status di luar tabel ditolak dengan `422 INVALID_TRANSITION`, konflik versi dengan `409 CONFLICT`, dan peserta aktif yang ditambahkan lagi dengan `409 STUDENT_ALREADY_ENROLLED`. Status bisnis pada tabel dapat berubah kembali selama entitas masih ada. Penghapusan data master yang bebas referensi mengakhiri siklus entitas. Status terminal operasi Arsip ditetapkan di [Arsip](12-archive-storage.md#124-status-operasi-dan-penghapusan).

Indeks daftar mencakup semester dan prodi kelas, prodi dan angkatan mahasiswa, departemen dosen, FK penugasan, serta `(kelas_id, jenis_dokumen, created_at DESC, id DESC)` untuk arsip. Tambahkan indeks `(state, next_attempt_at)` untuk pemulihan dan ukur query pada [target NFR](08-non-functional-requirements.md). Query keanggotaan menggunakan indeks unik pasangan. Gunakan indeks parsial untuk peserta aktif bila pengukuran membutuhkannya.

## 6.9 Migrasi dan seed

`bun run db:provision` menyiapkan role `app_runtime`, `app_migrator`, dan `app_archive_reconciler` pada stack lokal/uji dari `DATABASE_BOOTSTRAP_URL`. Role rekonsiliasi memakai kredensial terpisah di `ARCHIVE_RECONCILER_DATABASE_URL` dan hanya memiliki izin tabel yang diperlukan pada Arsip. `bun run db:migrate` menjalankan runner Drizzle pada Node dan memakai `DATABASE_MIGRATION_URL`; role migrasi memiliki kepemilikan DDL dan tidak dipakai oleh aplikasi saat melayani request. Migrasi versioned dikomit bersama ledger. Lokasi migrasi diselesaikan relatif pada modul runner. `bun run db:seed -- --profile dev` dan `bun run db:seed -- --profile qa` memakai skrip seed terpisah, deterministik, dan idempoten. Akun Administrator sintetis dibuat melalui Auth Admin API pada proyek yang dipilih, lalu profil disimpan di skema privat `academic`. Dataset QA lainnya ditambahkan oleh kartu data terkait. Bucket seed mulai kosong. Reset memakai runner yang sama. SQL starter adalah referensi pemetaan awal untuk migrasi versioned.

```ts
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const connectionString = process.env.DATABASE_MIGRATION_URL;
if (!connectionString) throw new Error("DATABASE_MIGRATION_URL is required");

const client = postgres(connectionString, { max: 1 });
const migrationsFolder = fileURLToPath(new URL("./migrations/", import.meta.url));

try {
  await client`CREATE SCHEMA IF NOT EXISTS academic`;
  await migrate(drizzle(client), {
    migrationsFolder,
    migrationsSchema: "academic",
  });
} finally {
  await client.end();
}
```

Bootstrap skema kontrol reset dan role basis data berjalan sebagai persiapan stack uji. Runner memastikan skema `academic` tersedia sebelum migrasi. Skema kontrol uji `ops` menyimpan satu baris `reset_state` dengan `id smallint` PK (nilai 1), `stack_id text` wajib tanpa default (nilai dari provisioning), `maintenance boolean` wajib (default false), `seed_profile text` nullable (default NULL, `dev` atau `qa`), `phase text` wajib (default `idle`), dan `updated_at timestamptz` wajib (default `now()`). Fase persisten adalah `idle`, `quiescing`, `database`, `auth`, `storage`, `seeding`, `verification`. Sistem hanya maju setelah fase berhasil, mengulang fase aktif saat pemulihan dengan seed yang sama, dan kembali ke `idle` saat verifikasi berhasil. Permintaan yang melanggar urutan atau konflik dengan seed aktif memberi `409 RESET_CONFLICT`. Lihat [kontrak reset](05-module-definitions.md#592-post-adminreset-state).
