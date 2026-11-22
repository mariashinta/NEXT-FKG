> **Arsip historis.** Gunakan [task breakdown aktif](../../task-breakdown/_index.md) untuk pekerjaan baru.

# Rincian Tugas Berdasarkan Acceptance Criteria (AC)
**Sistem NEXT — Operasional Akademik Pascasarjana dan Spesialis FKG**

> Arsip pemecahan tugas. Lihat [indeks kriteria penerimaan aktif](../../business/acceptance-criteria.md).

Dokumen ini memecah tugas makro di [`TASKS_BACKEND_FRONTEND.md`](TASKS_BACKEND_FRONTEND.md) dan [`ACCEPTANCE_CRITERIA.md`](../requirements/ACCEPTANCE_CRITERIA.md) menjadi unit tugas atomik per nomor **Acceptance Criteria (AC)**. Format ini dirancang khusus untuk mempermudah pembuatan **GitHub Issues & GitHub Projects (Kanban/Roadmap)**.

---

## 🎯 Panduan Konfigurasi GitHub Projects

### 1. Struktur Standar GitHub Issue
- **Title:** `[<AC-ID>] <Judul Kriteria>` (contoh: `[AC-MD-001.01] Membuat program studi`)
- **Milestone:** Dikelompokkan ke dalam 5 Milestone pengerjaan.
- **Labels Rekomendasi:**
  - **Modul:** `module:auth`, `module:master-data`, `module:kelas`, `module:operasional`, `module:arsip`, `module:dashboard`, `module:umum`
  - **Tipe:** `backend`, `frontend`, `fullstack`
  - **Prioritas:** `priority:P0-blocker`, `priority:P1-core`, `priority:P2-support`

### 2. Standar Template Body Issue
```markdown
## 📋 Kriteria Penerimaan
**ID:** AC-XXX-00X.XX
**User Story:** US-XXX-00X

- **DIBERIKAN** ...
- **KETIKA** ...
- **MAKA** ...

---

## 🛠️ Rincian Pekerjaan Teknis

### 🔹 Backend (BE)
- [ ] Task spesifik database / RLS / query / service / RPC
- [ ] Validasi Zod schema

### 🔹 Frontend (FE)
- [ ] UI Component & form handling
- [ ] State management & feedback/toast

### 🧪 Verifikasi & Pengujian (TDD)
- [ ] Unit test Vitest (RED -> GREEN -> REFACTOR)
- [ ] Zero-impact verifikasi (tidak merusak test lain)

---
**Ketergantungan:** [AC-xxx] / Tidak ada
```

---

## 📌 Milestone 1: Fondasi & Data Master (33 AC)
*Target: Sistem autentikasi admin Supabase siap dan seluruh entitas master data (Prodi, Semester, Matkul, Mahasiswa, Dosen) dapat dikelola manual maupun via impor massal XLSX/CSV.*

### 1. US-AUTH-001: Akses Administrator
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 1 | `AC-AUTH-001.01` | Masuk dengan kredensial valid | Auth | BE-01, FE-01 | Setup Supabase Auth `signInWithPassword`, manajemen cookie session `@supabase/ssr`. | Halaman login, form email/password, redirect ke `/dashboard` saat berhasil. | — |
| 2 | `AC-AUTH-001.02` | Menolak kredensial salah | Auth | BE-01, FE-01 | Penanganan error autentikasi Supabase, masking pesan error generik (mencegah enumerasi akun). | Alert/banner feedback pesan kegagalan login tanpa membuka detail email/password salah. | AC-AUTH-001.01 |
| 3 | `AC-AUTH-001.03` | Melindungi halaman internal | Auth | BE-01, FE-01 | Middleware Next.js (`middleware.ts`) untuk verifikasi session token pada route internal (`/dashboard/*`). | Redirect otomatis pengguna unauthenticated ke `/login` tanpa menampilkan flash UI internal. | AC-AUTH-001.01 |
| 4 | `AC-AUTH-001.04` | Mengakhiri sesi Administrator | Auth | BE-01, FE-01 | Supabase Auth `signOut`, pembersihan session cookie server-side. | Tombol/menu logout pada layout sidebar/header, pengalihan kembali ke `/login`. | AC-AUTH-001.01 |

---

### 2. US-MD-001: Program Studi
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 5 | `AC-MD-001.01` | Membuat program studi | Master Data | BE-02, FE-03 | Skema tabel `program_studi`, validasi Zod (kode, nama, jenjang PPDGS/S2/S3, kapasitas > 0), insert mutation. | Modal/dialog Tambah Prodi, form input dengan validasi react-hook-form, auto-refresh table. | AC-AUTH-001.03 |
| 6 | `AC-MD-001.02` | Memperbarui program studi | Master Data | BE-02, FE-03 | Query update data prodi, validasi field yang diubah, return record terbaru. | Aksi edit pada baris tabel prodi, populating form edit, sinkronisasi state UI. | AC-MD-001.01 |
| 7 | `AC-MD-001.03` | Menolak data wajib tidak valid | Master Data | BE-02, FE-03 | Constraint database (NOT NULL, CHECK jenjang in ('PPDGS', 'S2', 'S3')), error handler. | Inline field validation error message di bawah masing-masing input form prodi. | AC-MD-001.01 |
| 8 | `AC-MD-001.04` | Mencegah penghapusan prodi berelasi | Master Data | BE-02, FE-03 | Foreign key constraint check ke `mata_kuliah` & `kelas`, penolakan delete jika child record ada. | Dialog konfirmasi hapus prodi, penanganan alert jika server menolak penghapusan. | AC-MD-001.01 |

---

### 3. US-MD-002: Tahun Ajaran dan Semester
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 9 | `AC-MD-002.01` | Membuat semester | Master Data | BE-03, FE-04 | Skema tabel `tahun_ajaran`, validasi nama periode (misal: "2024/2025"), tipe Ganjil/Genap/Antara. | Halaman semester, formulir tambah tahun ajaran & semester, tabel daftar periode. | AC-AUTH-001.03 |
| 10 | `AC-MD-002.02` | Mengaktifkan semester | Master Data | BE-03, FE-04 | Mutasi update untuk set `is_active = true` pada semester yang dipilih. | Tombol aksi/toggle "Aktifkan", badge penanda visual semester aktif. | AC-MD-002.01 |
| 11 | `AC-MD-002.03` | Mendukung lebih dari satu semester aktif | Master Data | BE-03, FE-04 | Hapus batasan single active semester sehingga beberapa semester dapat berstatus `is_active = true` bersamaan. | Toggle switch aktif/nonaktif independen per semester, multi-semester aktif ditampilkan di UI. | AC-MD-002.02 |
| 12 | `AC-MD-002.04` | Mencegah penghapusan semester yang memiliki kelas | Master Data | BE-03, FE-04 | Foreign key constraint check ke tabel `kelas`, blokir `delete` jika terdapat kelas terhubung. | Pesan kesalahan informatif saat user mencoba menghapus semester yang sudah memiliki kelas. | AC-MD-002.01 |

---

### 4. US-MD-003: Mata Kuliah
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 13 | `AC-MD-003.01` | Membuat mata kuliah (Tanpa SKS) | Master Data | BE-04, FE-05 | Skema tabel `mata_kuliah` (kolom SKS ditiadakan), relasi FK ke `program_studi`, kolom kode dan nama. | Dialog Tambah Matkul tanpa input SKS, dropdown prodi, tabel matkul TanStack. | AC-MD-001.01 |
| 14 | `AC-MD-003.02` | Menolak kode ganda atau prodi tidak valid | Master Data | BE-04, FE-05 | UNIQUE constraint pada kolom `kode` matkul, validasi FK prodi_id. | Tampilan error spesifik jika kode sudah terpakai atau prodi tidak dipilih. | AC-MD-003.01 |
| 15 | `AC-MD-003.03` | Memperbarui mata kuliah | Master Data | BE-04, FE-05 | Query update data mata kuliah, validasi keunikan kode saat diedit. | Form ubah matkul, validasi perubahan, pembaruan baris data pada tabel. | AC-MD-003.01 |
| 16 | `AC-MD-003.04` | Mencegah penghapusan matkul yang digunakan kelas | Master Data | BE-04, FE-05 | Foreign key constraint check ke tabel `kelas`, tolak operasi hapus matkul berelasi. | Tombol hapus dengan konfirmasi aman; tampilkan error jika matkul terpakai oleh kelas. | AC-MD-003.01 |

---

### 5. US-MD-004: Data Mahasiswa Manual
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 17 | `AC-MD-004.01` | Menambahkan mahasiswa manual | Master Data | BE-05, FE-06 | Skema tabel `mahasiswa`, kolom NIM, nama, angkatan, prodi_id, status (aktif/cuti/lulus/keluar). | Form tambah mahasiswa, selector prodi, radio/select status, tabel data mahasiswa. | AC-MD-001.01 |
| 18 | `AC-MD-004.02` | Mencegah NIM ganda | Master Data | BE-05, FE-06 | UNIQUE constraint pada kolom `nim` di database, validasi duplikasi. | Pesan kesalahan form spesifik "NIM sudah terdaftar dalam sistem". | AC-MD-004.01 |
| 19 | `AC-MD-004.03` | Memperbarui dan menghapus data mahasiswa (Aksi Ubah & Hapus) | Master Data | BE-05, FE-06 | Query update dan delete profil mahasiswa. | Kolom aksi tabel hanya menyediakan tombol Ubah dan Hapus; form modal ubah pre-filled. | AC-MD-004.01 |
| 20 | `AC-MD-004.04` | Mencegah penghapusan mahasiswa di kelas | Master Data | BE-05, FE-06 | FK constraint check ke tabel `kelas_mahasiswa`, blokir penghapusan jika terdaftar di kelas. | Peringatan proteksi riwayat kelas saat admin mencoba menghapus data mahasiswa. | AC-MD-004.01 |

---

### 6. US-MD-005: Impor Massal Mahasiswa
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 21 | `AC-MD-005.01` | Mengunduh templat mahasiswa | Master Data | BE-06, FE-07 | Endpoint/helper penyedia berkas templat Excel (XLSX/CSV) dengan header standar mahasiswa. | Tombol "Unduh Templat" di header tabel mahasiswa, pemicu download otomatis. | AC-MD-004.01 |
| 22 | `AC-MD-005.02` | Mengimpor baris mahasiswa valid | Master Data | BE-06, FE-07 | Parser berkas XLSX/CSV (menggunakan library `exceljs`), batch insert baris valid ke database. | Komponen dropzone/file input, progress bar impor, ringkasan total berhasil & gagal. | AC-MD-005.01 |
| 23 | `AC-MD-005.03` | Melewati NIM duplikat pada impor | Master Data | BE-06, FE-07 | Deduplikasi NIM internal berkas + cek eksistensi di DB; skip duplikat tanpa menggagalkan seisi file. | Rekap baris gagal dengan rincian nomor baris dan keterangan "NIM duplikat". | AC-MD-005.02 |
| 24 | `AC-MD-005.04` | Menolak berkas impor tidak valid | Master Data | BE-06, FE-07 | Validasi struktur berkas, ekstensi file, dan kelengkapan header wajib sebelum proses parsing. | Notifikasi error format file jika berkas rusak atau kolom wajib hilang. | AC-MD-005.02 |
| 25 | `AC-MD-005.05` | Menyimpan baris valid dari berkas campuran | Master Data | BE-06, FE-07 | Implementasi partial insertion transaksional (baris benar tetap tersimpan, baris salah dilaporkan). | Modal hasil impor dengan tabel rincian baris gagal yang dapat di-download/ditinjau. | AC-MD-005.03 |

---

### 7. US-MD-006: Data Dosen Manual
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 26 | `AC-MD-006.01` | Menambahkan data dosen (NIP, Nama, Departemen) | Master Data | BE-07, FE-08 | Skema tabel `dosen`, kolom NIP, nama, departemen (status kepegawaian & keahlian dihapus). | Form tambah dosen dengan input NIP, Nama, dan Departemen; tabel dosen. | AC-AUTH-001.03 |
| 27 | `AC-MD-006.02` | Mencegah NIP ganda | Master Data | BE-07, FE-08 | UNIQUE constraint pada kolom `nip`, validasi keunikan identitas. | Validasi form dengan pesan spesifik jika NIP sudah terdaftar. | AC-MD-006.01 |
| 28 | `AC-MD-006.03` | Memperbarui data dosen melalui pop-up (Aksi Ubah & Hapus) | Master Data | BE-07, FE-08 | Query update data dosen (NIP, Nama, Departemen, Status Aktif/Tidak Aktif). | Kolom aksi tabel hanya Ubah dan Hapus; tombol Ubah membuka pop-up NIP, Nama, Departemen, Status. | AC-MD-006.01 |
| 29 | `AC-MD-006.04` | Mencegah penghapusan dosen bertugas | Master Data | BE-07, FE-08 | FK constraint check ke tabel `kelas_dosen`, tolak hapus jika dosen sedang/pernah ditugaskan. | Konfirmasi dialog proteksi penugasan saat admin mencoba menghapus dosen. | AC-MD-006.01 |

---

### 8. US-MD-007: Impor Massal Dosen
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 30 | `AC-MD-007.01` | Mengunduh templat dosen | Master Data | BE-08, FE-09 | Endpoint/helper penyedia berkas templat Excel (XLSX/CSV) dengan header kolom ringkas `nip,nama,departemen`. | Tombol "Unduh Templat Dosen" di antarmuka dosen, auto-download file. | AC-MD-006.01 |
| 31 | `AC-MD-007.02` | Mengimpor baris dosen valid | Master Data | BE-08, FE-09 | Parser XLSX/CSV dosen `nip,nama,departemen`, batch insert ke tabel `dosen`. | Area upload berkas dosen, indikator proses parsing, rekap jumlah data masuk. | AC-MD-007.01 |
| 32 | `AC-MD-007.03` | Melewati NIP duplikat | Master Data | BE-08, FE-09 | Deteksi NIP ganda (di file dan DB), catat baris duplikat, lanjutkan baris unik lainnya. | Tampilan rincian baris yang dilewati beserta nomor baris dan alasan NIP ganda. | AC-MD-007.02 |
| 33 | `AC-MD-007.04` | Menolak berkas dosen tidak valid | Master Data | BE-08, FE-09 | Validasi integritas berkas, verifikasi header kolom wajib (`nip,nama,departemen`). | Banner error penolakan berkas jika format tidak sesuai atau kolom wajib hilang. | AC-MD-007.02 |

---

## 📌 Milestone 2: Pengelolaan Kelas & Penugasan (16 AC)
*Target: Pembuatan kelas perkuliahan dengan Tahun Angkatan, penambahan peserta dengan filter prodi & angkatan, penugasan dosen pengampu dengan filter departemen (penguji ditiadakan), serta filter dan dasbor kelas.*

### 9. US-KL-001: Pembuatan Kelas
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 34 | `AC-KL-001.01` | Membuat kelas dengan nama otomatis berdasarkan prodi dan angkatan | Kelas | BE-09, FE-10 | Skema tabel `kelas` menyimpan `tahun_angkatan` dan `nama_kelas` hasil format jenjang - kode program studi - tahun angkatan; relasi ke `mata_kuliah`, `program_studi`, dan `tahun_ajaran` (aktif). | Formulir Buat Kelas menampilkan nama otomatis dari jenjang, kode prodi, dan tahun angkatan; dropdown mata kuliah & prodi. | AC-MD-002.02, AC-MD-003.01 |
| 35 | `AC-KL-001.02` | Menolak kelas tanpa data wajib | Kelas | BE-09, FE-10 | Validasi Zod dan constraint DB: tolak kelas jika tidak ada semester aktif atau field kosong. | Validasi form di sisi klien, pesan error informatif jika semester aktif belum disetel. | AC-KL-001.01 |
| 36 | `AC-KL-001.03` | Menampilkan kelas baru pada daftar | Kelas | BE-09, FE-10 | Query retrieve kelas beserta relasi data induk; return ID kelas baru pasca insert. | Pengalihan/tautan langsung ke halaman detail kelas baru setelah berhasil dibuat. | AC-KL-001.01 |

---

### 10. US-KL-002: Pendaftaran Peserta Kelas
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 37 | `AC-KL-002.01` | Mendaftarkan mahasiswa dengan filter prodi & angkatan | Kelas | BE-10, FE-11 | Endpoint batch insert peserta kelas join mahasiswa dengan filter prodi & angkatan. | Modal Tambah Peserta dengan filter Program Studi dan Tahun Angkatan, checkbox pilihan mahasiswa. | AC-KL-001.01, AC-MD-004.01 |
| 38 | `AC-KL-002.02` | Mencegah peserta ganda | Kelas | BE-10, FE-11 | Composite PRIMARY KEY / UNIQUE `(kelas_id, mahasiswa_id)` pada tabel `kelas_mahasiswa`. | Filter pencarian otomatis menyembunyikan/menonaktifkan mahasiswa yang sudah terdaftar. | AC-KL-002.01 |
| 39 | `AC-KL-002.03` | Menghapus peserta dari kelas | Kelas | BE-10, FE-11 | Query delete dari `kelas_mahasiswa` berdasarkan `kelas_id` dan `mahasiswa_id`. | Tombol hapus/keluarkan pada baris tabel peserta, pembaruan counter jumlah peserta. | AC-KL-002.01 |
| 40 | `AC-KL-002.04` | Menggunakan daftar peserta terbaru | Kelas | BE-10, FE-11 | Query aggregate hitung peserta (`count(mahasiswa_id)`) dan join peserta terurut abjad/NIM. | Sinkronisasi counter peserta pada badge header kelas dan data tabel peserta. | AC-KL-002.01 |

---

### 11. US-KL-003: Penugasan Dosen
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 41 | `AC-KL-003.01` | Menetapkan satu PJMK dengan filter departemen | Kelas | BE-11, FE-12 | Skema `kelas_dosen`, kolom `peran` enum ('pjmk', 'pengampu'); simpan penugasan. | Tab Penugasan Dosen, filter Departemen untuk Dosen PJMK, pemilih dosen untuk peran PJMK, badge visual penanda PJMK. | AC-KL-001.01, AC-MD-006.01 |
| 42 | `AC-KL-003.02` | Menetapkan dosen pengampu dengan filter departemen | Kelas | BE-11, FE-12 | Dukungan relasi multiple dosen pengampu per kelas; query filter by departemen. | Pop-up modal Tambah Pengampu dilengkapi filter Departemen dosen; tampilkan seluruh pengampu terpilih. | AC-KL-003.01 |
| 43 | `AC-KL-003.03` | Menghapus dosen pengampu dari penugasan | Kelas | BE-11, FE-12 | Query delete penugasan dosen pengampu dari tabel `kelas_dosen`. | Tombol Hapus/Delete pada tiap baris pengampu terpilih dengan konfirmasi. | AC-KL-003.02 |
| 44 | `AC-KL-003.04` | Dosen penguji ditiadakan (Pengampu = Penguji) | Kelas | BE-11, FE-12 | Enum `peran_dosen_kelas` hanya 'pjmk' dan 'pengampu'; tidak ada tabel/role penguji. | Bagian tabel Dosen Penguji ditiadakan di UI (Dosen Pengampu otomatis bertindak sebagai Penguji). | AC-KL-003.01 |
| 45 | `AC-KL-003.05` | Memperbarui dokumen pasca penugasan | Kelas | BE-11, FE-12 | Kueri penugasan terbaru (PJMK dan semua Dosen Pengampu) selalu di-fetch sebelum generate dokumen/tampilan. | Tampilan rincian info kelas menampilkan PJMK dan seluruh Pengampu terkini. | AC-KL-003.01 |

---

### 12. US-KL-004: Dasbor Kelas
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 46 | `AC-KL-004.01` | Menampilkan ringkasan daftar kelas | Kelas | BE-12, FE-13 | Query view / join kelas dengan matkul, prodi, PJMK, dan jumlah peserta. | Tabel daftar kelas: kolom kode, matkul, prodi, nama PJMK, dan total mahasiswa. | AC-KL-001.01 |
| 47 | `AC-KL-004.02` | Menyaring daftar kelas | Kelas | BE-12, FE-13 | Kueri filtering dinamis berdasarkan parameter `tahun_ajaran_id` dan `prodi_id`. | Dropdown filter semester dan prodi di atas tabel kelas dengan respons instan. | AC-KL-004.01 |
| 48 | `AC-KL-004.03` | Menampilkan nilai kosong dengan jelas | Kelas | BE-12, FE-13 | Formatting query (NULL coalesce): jika belum ada PJMK atau peserta = 0. | Tampilan placeholder "Belum ditentukan" untuk PJMK dan badge "0 Mahasiswa". | AC-KL-004.01 |
| 49 | `AC-KL-004.04` | Menampilkan hasil tanpa kelas (Empty state) | Kelas | BE-12, FE-13 | Penanganan query result array kosong `[]` tanpa error. | Komponen Empty State elegan dengan ilustrasi dan tombol "Buat Kelas Baru". | AC-KL-004.01 |

---

## 📌 Milestone 3: Dokumen Operasional & Nilai (18 AC)
*Target: Generator DHK dan DHUN serta input/ekspor nilai menggunakan kelas, mata kuliah, dan semester terikat pada detail kelas tanpa filter data di layar; format ekspor dan jenis ujian tetap dapat dipilih.*

### 13. US-OP-001: Ekspor Daftar Hadir Kuliah (DHK)
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 50 | `AC-OP-001.01` | Mengekspor DHK (PDF & Excel) | Operasional | BE-13, FE-14 | Generator @react-pdf & exceljs format DHK (PDF & .xlsx) terstandarisasi tanpa konfigurasi ukuran kertas. | Header pratinjau menampilkan pilihan format PDF/Excel, tombol Print, dan Unduh Dokumen yang sejajar. | AC-KL-002.04, AC-KL-003.05 |
| 51 | `AC-OP-001.02` | Memuat pertemuan 1-16 & tanda tangan | Operasional | BE-13, FE-14 | Grid tabel presensi 16 kolom pertemuan standar admin FKG, identitas kelas, ruang tanda tangan PJMK. | Pratinjau langsung tampil mengikuti kelas aktif; layout memastikan 16 pertemuan dan kotak tanda tangan proporsional. | AC-OP-001.01 |
| 52 | `AC-OP-001.03` | Memperbarui hasil ekspor DHK | Operasional | BE-13, FE-14 | Fetch data peserta & dosen teraktual saat tombol generate di-klik. | Hasil download PDF/Excel selalu mencerminkan susunan peserta & dosen paling mutakhir. | AC-OP-001.01 |
| 53 | `AC-OP-001.04` | Menangani kelas tanpa peserta pada DHK | Operasional | BE-13, FE-14 | Validasi jumlah peserta > 0 sebelum membuat berkas DHK, tolak ekspor kosong. | Disabled state / toast peringatan: "Kelas belum memiliki peserta untuk diekspor". | AC-OP-001.01 |

---

### 14. US-OP-002: Ekspor Daftar Hadir Ujian dan Nilai (DHUN)
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 54 | `AC-OP-002.01` | Menggunakan konteks kelas untuk dokumen DHUN | Operasional | BE-14, FE-15 | Service generator DHUN memakai `kelasId` yang sedang dibuka dengan format PDF atau Excel (.xlsx). | Tanpa filter kelas, mata kuliah, atau semester; header pratinjau menampilkan pilihan jenis ujian dan format, serta tombol Print dan Unduh Dokumen yang sejajar. | AC-KL-002.04 |
| 55 | `AC-OP-002.02` | Memuat presensi ujian dan nilai mahasiswa | Operasional | BE-14, FE-15 | Tabel dokumen terpadu: presensi ujian, nilai angka (atau — bila tidak tersedia), nilai huruf, berita acara, tanda tangan PJMK & Pengampu. | Pratinjau dokumen DHUN memuat kolom tanda tangan ujian dan rekap nilai secara rapi. | AC-OP-002.01 |
| 56 | `AC-OP-002.03` | Memperbarui peserta pada hasil ekspor DHUN | Operasional | BE-14, FE-15 | Kueri real-time peserta dan nilai kelas sebelum proses ekspor dijalankan. | Unduhan DHUN langsung terupdate jika ada penambahan mahasiswa atau perubahan nilai. | AC-OP-002.01 |
| 57 | `AC-OP-002.04` | Menangani kelas tanpa peserta pada DHUN | Operasional | BE-14, FE-15 | Pengecekan guard clause jumlah peserta kelas, cegah file dummy tak bermakna. | Peringatan visual interaktif jika peserta masih kosong saat tombol diklik. | AC-OP-002.01 |

---

### 15. US-OP-003: Pencatatan dan Konversi Nilai
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 58 | `AC-OP-003.01`, `AC-OP-003.07` | Memilih metode input angka atau huruf | Operasional | BE-15, FE-16 | Skema tabel `nilai` dengan metode input per baris; konversi angka ke huruf atau simpan huruf langsung tanpa nilai angka. | Pemilih metode input angka/huruf; input dan validasi sesuai metode; angka dikonversi otomatis, huruf langsung; satu tombol Simpan nilai. | AC-KL-002.01 |
| 59 | `AC-OP-003.02` | Mengonversi nilai pada ambang batas | Operasional | BE-15, FE-16 | Unit test & logic: 85=A, 75=B+, 65=B, 55=C+, 45=C, 35=D secara presisi tanpa pembulatan keliru. | Nilai huruf pada badge berubah seketika saat angka ambang batas dimasukkan. | AC-OP-003.01 |
| 60 | `AC-OP-003.03` | Mengonversi nilai ekstrem (100 dan 0) | Operasional | BE-15, FE-16 | Validasi batas batas atas 100=A dan batas batas bawah 0=E. | Indikator visual akurat untuk nilai ekstrem tanpa crash perhitungan. | AC-OP-003.01 |
| 61 | `AC-OP-003.04` | Menolak nilai tidak valid | Operasional | BE-15, FE-16 | CHECK constraint rentang angka dan enum nilai huruf yang diizinkan. | Tandai baris dan tampilkan pesan validasi sesuai metode input. | AC-OP-003.01 |
| 62 | `AC-OP-003.05` | Mempertahankan nilai tersimpan | Operasional | BE-15, FE-16 | Query select data nilai join mahasiswa, konsistensi data terurut. | Nilai tersimpan tetap muncul konsisten saat halaman kelas dibuka kembali. | AC-OP-003.01 |
| 63 | `AC-OP-003.06` | Menampilkan nilai untuk kelas yang sedang dibuka | Operasional | BE-15, FE-16 | Kueri nilai mengikuti kelas, semester, dan mata kuliah pada detail kelas. | Tidak ada filter kelas/semester/mata kuliah; daftar nilai dan keadaan kosong mengikuti kelas yang sedang dibuka. Satu tombol Simpan nilai berada di bawah tabel input, di kanan ringkasan jumlah mahasiswa. | AC-OP-003.01 |

---

### 16. US-OP-004: Ekspor Formulir Nilai dari Tab Input Nilai
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 64 | `AC-OP-004.01` | Mencetak atau mengunduh formulir nilai dari tab Input Nilai | Operasional | BE-16, FE-17 | Generator dokumen memuat nilai angka dan huruf terbaru; tampilkan — untuk angka yang tidak tersedia pada input huruf. | Pratinjau selalu tampil sesuai kelas yang sedang dibuka tanpa filter tambahan; pilihan format, tombol Print, dan Unduh Dokumen sejajar di atas pratinjau. | AC-OP-003.05 |
| 65 | `AC-OP-004.02` | Memperbarui hasil ekspor formulir nilai | Operasional | BE-16, FE-17 | Ambil nilai tersimpan terbaru sebelum berkas dibuat. | Pratinjau dan file unduhan selalu memuat nilai yang sama dengan tabel nilai tersimpan. | AC-OP-004.01 |

---

## 📌 Milestone 4: Pengarsipan & Pelacakan Berkas (24 AC)
*Target: Pengelolaan riwayat unggahan DHK dan DHUN per kelas, status ringkasan (Menunggu dan Sudah Unggah), pratinjau/hapus per record, serta satu menu Arsip hanya-lihat di grup Workspace.*

### 17. US-AR-001: Pengarsipan Daftar Hadir Kuliah (DHK)
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 67 | `AC-AR-001.01` | Menyimpan pindai DHK (max 5MB) | Arsip | BE-17, FE-18 | Supabase Storage bucket `arsip`, insert record baru ke tabel `arsip_dokumen` jenis 'dhk', status 'sudah_unggah'; tidak mengubah record sebelumnya. | Dropzone unggah DHK pada tab Arsip detail kelas, feedback proses unggah, serta riwayat per kelas. Menu global hanya lihat. | AC-KL-001.01 |
| 68 | `AC-AR-001.02` | Menolak berkas DHK melebihi 5MB/tipe salah | Arsip | BE-17, FE-18 | Validasi MIME-type (PDF, JPG, PNG) dan ukuran `<= 5242880 bytes` di server & storage rule. | Validasi client-side instan dengan pesan error ukuran atau format berkas tidak didukung. | AC-AR-001.01 |
| 69 | `AC-AR-001.03` | Menangani kegagalan unggah DHK | Arsip | BE-17, FE-18 | Rollback transaksi database jika penyimpanan file ke storage gagal. | Toast notifikasi error kegagalan unggah, status arsip tetap Menunggu. | AC-AR-001.01 |
| 70 | `AC-AR-001.04` | Menambah versi DHK ke riwayat | Arsip | BE-17, FE-18 | Upload versi baru menyimpan metadata dan file sebagai record historis terpisah. | Versi baru muncul di atas riwayat DHK kelas; unggahan terdahulu tetap tersedia. | AC-AR-001.01 |

---

### 18. US-AR-002: Pengarsipan Daftar Hadir Ujian dan Nilai (DHUN)
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 71 | `AC-AR-002.01` | Menyimpan pindai DHUN (max 5MB) | Arsip | BE-17, FE-19 | Insert setiap unggahan DHUN sebagai record terpisah di tabel `arsip_dokumen`, status 'sudah_unggah'. | Area unggah DHUN tersedia pada tab Arsip detail kelas; setiap unggahan masuk riwayat kelas. Menu global hanya lihat. | AC-KL-001.01 |
| 72 | `AC-AR-002.02` | Menolak berkas tidak sesuai | Arsip | BE-17, FE-19 | Filter ketat MIME-type dan batas ukuran 5 MB untuk DHUN. | Peringatan batasan berkas yang jelas sebelum proses unggah dikirim. | AC-AR-002.01 |
| 73 | `AC-AR-002.03` | Memisahkan status 2 jenis dokumen arsip | Arsip | BE-18, FE-19 | Hitung status terkini per jenis dokumen dari record yang masih tersimpan; DHK dan DHUN tetap independen. | Status ringkasan DHK tidak mempengaruhi DHUN; halaman kelas menampilkan semua record unggahan. | AC-AR-002.01 |

---

### 19. US-AR-003: Pelacakan Status Arsip
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 75 | `AC-AR-003.01` | Menampilkan status sebelum unggah (Menunggu) | Arsip | BE-18, FE-20 | Query status default 'menunggu' jika belum ada berkas diunggah untuk kelas tsb. | Badge abu-abu/kuning bertuliskan "Menunggu" pada baris dokumen yang belum diunggah. | AC-KL-001.01 |
| 76 | `AC-AR-003.02` | Menampilkan status setelah unggah (Sudah Unggah) | Arsip | BE-18, FE-20 | Update status menjadi 'sudah_unggah' setelah berkas tersimpan di storage (hanya ada 2 status). | Badge hijau bertuliskan "Sudah unggah" menandakan dokumen telah diarsipkan. | AC-AR-001.01 |
| 78 | `AC-AR-003.04` | Menampilkan riwayat arsip kelas | Arsip | BE-18, FE-20 | Query seluruh record DHK/DHUN memakai `kelas_id`, urut terbaru lebih dulu; status ringkasan tetap dihitung terpisah per tipe. | Tab Arsip Digital hanya menampilkan berkas yang diunggah untuk kelas aktif, termasuk beberapa record per tipe. | AC-AR-003.01 |

---

### 20. US-AR-004: Pengelolaan dan Edit Arsip Digital
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 79 | `AC-AR-004.01` | Aksi pada setiap record riwayat | Arsip | BE-19, FE-21 | Handler menerima ID record arsip yang dipilih. | Aksi Pratinjau dan Hapus tersedia pada baris riwayat dokumen. | AC-AR-001.01 |
| 80 | `AC-AR-004.02` | Pratinjau dokumen arsip (Preview) | Arsip | BE-19, FE-21 | Signed URL generator Supabase Storage berdurasi terbatas untuk preview berkas. | Modal preview dokumen (PDF viewer / Image viewer) saat tombol "Preview Dokumen" ditekan. | AC-AR-004.01 |
| 81 | `AC-AR-004.03` | Menambah unggahan versi baru | Arsip | BE-19, FE-21 | Handler menyimpan file dan metadata sebagai record baru, bukan menimpa file sebelumnya. | Dialog unggah menambahkan berkas baru ke bagian teratas riwayat. | AC-AR-004.01 |
| 82 | `AC-AR-004.04` | Menghapus satu record arsip | Arsip | BE-19, FE-21 | Hapus file dan metadata berdasarkan ID record terpilih; status jenis kembali `menunggu` hanya jika tidak ada record lain. | Konfirmasi hapus berlaku untuk satu baris dan riwayat lainnya tetap tampil. | AC-AR-004.01 |

---

### 21. US-AR-005: Rekapitulasi Kelengkapan Arsip
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 85 | `AC-AR-005.01` | Menyaring rekapitulasi arsip | Arsip | BE-20, FE-22 | Query agregasi status arsip 2 dokumen (DHK & DHUN) dengan filter `tahun_ajaran_id` dan `prodi_id`. | Dropdown filter semester dan prodi pada halaman Arsip. | AC-MD-002.02 |
| 86 | `AC-AR-005.02` | Menampilkan kelengkapan arsip (skala 2 dokumen) | Arsip | BE-20, FE-22 | Kueri kelengkapan: hitung berapa dari 2 dokumen (DHK dan DHUN) yang sudah unggah per kelas. | Visualisasi badge kelengkapan (misal "2/2 Selesai", "1/2 Lengkap") dan tabel rincian status. | AC-AR-005.01 |
| 87 | `AC-AR-005.03` | Memperbarui rekapitulasi setelah perubahan | Arsip | BE-20, FE-22 | Invalidation cache / revalidasi server action setelah ada unggahan atau edit/delete arsip. | Data statistik dan tabel rekapitulasi ter-refresh seketika mencerminkan data terbaru. | AC-AR-005.02 |
| 88 | `AC-AR-005.04` | Mengekspor rekapitulasi arsip ke Excel | Arsip | BE-20, FE-22 | Service ekspor XLSX rekapitulasi memuat semester, prodi, kelas, status DHK, status DHUN, & kelengkapan. | Tombol "Ekspor Rekapitulasi (.xlsx)", download otomatis file laporan. | AC-AR-005.02 |
| 89 | `AC-AR-005.05` | Menangani cakupan rekapitulasi tanpa data | Arsip | BE-20, FE-22 | Penanganan empty query filter: return structure valid dengan count 0. | Tampilan tabel kosong dengan keterangan informatif saat tidak ada kelas di filter tsb. | AC-AR-005.01 |

---

## 📌 Milestone 5: Dasbor Operasional & Penguatan Lintas Fitur (7 AC)
*Target: Tampilan dasbor utama eksekutif (ringkasan prodi, kelas aktif, mahasiswa aktif, progres arsip), serta pemenuhan kriteria nonfungsional umum (keamanan, konsistensi data, error handling, performa).*

### 22. US-DASH-001: Ringkasan Operasional Dasbor
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 90 | `AC-DASH-001.01` | Menampilkan ringkasan saat data tersedia | Dashboard | BE-20, FE-02 | Kueri komputasi KPI: total prodi, total kelas semester aktif, total mhs aktif, rekap arsip. | Kartu metrik KPI (4 kartu statistik) dan diagram ringkasan progres arsip. | AC-MD-001.01, AC-KL-001.01 |
| 91 | `AC-DASH-001.02` | Menampilkan keadaan tanpa data (Zero State) | Dashboard | BE-20, FE-02 | Safe navigation saat belum ada semester aktif / data kosong (nilai 0). | Tampilan angka 0 dan label penjelas tanpa error layar putih (blank screen). | AC-DASH-001.01 |
| 92 | `AC-DASH-001.03` | Menangani kegagalan pemuatan dasbor | Dashboard | BE-21, FE-02 | Penanganan exception query dasbor, error response format terstruktur. | Error Boundary UI pada dasbor dengan tombol "Muat Ulang / Coba Lagi". | AC-DASH-001.01 |

---

### 23. Kriteria Umum (Lintas Fitur)
| No | AC ID | Judul Kriteria | Modul | Ref BE/FE | Rincian Backend (BE) | Rincian Frontend (FE) | Ketergantungan |
|---|---|---|---|---|---|---|---|
| 93 | `AC-UMUM.01` | Membatasi akses penuh hanya Administrator | Keamanan | BE-01, FE-01 | Row Level Security (RLS) pada seluruh tabel: tolak akses anonim/non-admin. | Proteksi client-side dan server-side route guards di seluruh menu sistem. | AC-AUTH-001.03 |
| 94 | `AC-UMUM.02` | Menampilkan data terakhir tersimpan | Konsistensi | BE-21, FE-23 | Revalidasi cache Next.js (`revalidatePath` / `revalidateTag`) pasca mutasi. | Refetch data otomatis, menghindari tampilan stale data setelah proses simpan. | Seluruh modul |
| 95 | `AC-UMUM.03` | Menangani operasi gagal tanpa efek samping | Reliabilitas | BE-21, FE-23 | Transaksional database (ACID): kegagalan tidak meninggalkan data parsial/sukses semu. | Pesan error perbaikan yang jelas, form state lama tidak hilang saat gagal simpan. | Seluruh modul |
| 96 | `AC-UMUM.04` | Memenuhi target waktu respon & performa | Performa | BE-21, FE-23 | Pengindeksan database pada foreign key dan filter query; optimasi bundling @react-pdf/exceljs. | Skeleton loader saat pengambilan data, waktu muat halaman < 2 detik. | Seluruh modul |

---

## 🚀 Panduan Eksekusi ke GitHub Issues

Jika menggunakan **GitHub CLI (`gh`)**, Anda dapat membuat issue secara terprogram menggunakan template berikut:

```bash
gh issue create \
  --title "[AC-MD-001.01] Membuat program studi" \
  --milestone "Milestone 1: Fondasi & Data Master" \
  --label "module:master-data,fullstack,priority:P1-core" \
  --body "## 📋 Kriteria Penerimaan
- **DIBERIKAN** Administrator mengisi kode, nama, jenjang PPDGS/S2/S3, dan kapasitas valid
- **KETIKA** Administrator menyimpan data
- **MAKA** sistem menyimpan program studi DAN program studi muncul pada daftar

---
## 🛠️ Rincian Pekerjaan Teknis
### 🔹 Backend
- [ ] Validasi skema Zod Program Studi
- [ ] Insert mutation Supabase
- [ ] Unit test create program studi

### 🔹 Frontend
- [ ] Form dialog Tambah Prodi
- [ ] Integrasi react-hook-form
- [ ] Notifikasi toast keberhasilan"
```
