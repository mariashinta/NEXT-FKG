# Product Requirements Document (PRD)
**Sistem Manajemen Operasional Akademik Pascasarjana & Spesialis Kedokteran Gigi (NEXT)**

## 1. Executive Summary

### 1.1 Latar Belakang Masalah
Fakultas Kedokteran Gigi (FKG) saat ini mengelola 3 jenjang pendidikan lanjutan: Program Pendidikan Dokter Gigi Spesialis (PPDGS), Magister (S2), dan Doktoral (S3). Pengelolaan data akademik, penugasan dosen, serta pengarsipan dokumen perkuliahan (Daftar Hadir Kuliah, Daftar Hadir Ujian, dan Nilai) masih banyak yang dilakukan secara manual dan mengandalkan arsip fisik. Hal ini mengakibatkan:
- Kesulitan dalam pencarian dan pelacakan dokumen fisik.
- Rentannya risiko kehilangan atau kerusakan arsip.
- Proses pelaporan dan rekapitulasi data yang memakan waktu lama.
- Inefisiensi dalam pengelolaan kelas dan pemantauan penugasan dosen.

### 1.2 Tujuan Produk
Aplikasi **NEXT** bertujuan untuk mendigitalisasi dan mengotomatisasi proses operasional akademik di lingkungan pascasarjana dan spesialis FKG. Tujuan spesifik meliputi:
- Sentralisasi data master (mahasiswa, dosen, mata kuliah, program studi).
- Manajemen kelas, penugasan dosen (PJMK, Pengampu, Penguji), dan plotting mahasiswa yang efisien.
- Digitalisasi dan kemudahan pencetakan/export dokumen operasional (DHK, DHU, Form Nilai).
- Pembangunan repositori digital untuk pengarsipan dan verifikasi dokumen yang sudah ditandatangani basah.

### 1.3 Target Pengguna
- **Administrator Akademik FKG**: Sebagai pengguna tunggal (*primary user*) sistem yang bertanggung jawab penuh mengelola seluruh siklus operasional perkuliahan per semester: pengelolaan data master, plotting dosen dan mahasiswa, pencetakan dokumen fisik (DHK & DHU), input nilai hasil evaluasi, serta pengarsipan digital berkas bertanda tangan basah.
*(Catatan: Dosen dan Mahasiswa diperlakukan sebagai entitas data yang dikelola dalam sistem, bukan pengguna langsung yang melakukan login).*

### 1.4 Ruang Lingkup
**In-Scope:**
- Manajemen data master (Prodi, Semester, Mata Kuliah, Dosen, Mahasiswa).
- Manajemen kelas, penugasan dosen (PJMK, Pengampu, Penguji), dan plotting mahasiswa peserta.
- Export dokumen perkuliahan dan evaluasi (DHK, DHU, Lembar Nilai) siap cetak ukuran standar A4/F4.
- Input nilai mahasiswa melalui angka dengan konversi otomatis atau huruf secara langsung.
- Sistem pengarsipan digital dan tracking status berkas fisik hasil *scan* yang bertanda tangan basah.
- Dashboard rekapitulasi kelengkapan operasional dan arsip per semester.

**Out-of-Scope:**
- Portal mandiri untuk Mahasiswa (Student Portal).
- Portal mandiri untuk Dosen (Dosen tidak login langsung; data dan berkas dikelola oleh Admin).
- Sistem e-Learning/LMS (Learning Management System) untuk materi kuliah dan tugas daring.
- Modul pendaftaran dan seleksi mahasiswa baru (PMB).
- Sistem penggajian dan honorarium dosen.

---

## 2. Stakeholder & Persona

| Persona / Stakeholder | Peran & Deskripsi | Keterkaitan dengan Sistem |
|---|---|---|
| **Administrator Akademik FKG** *(Primary User)* | Pengguna operasional utama sistem yang mengelola data master, membuat kelas, mencetak dokumen perkuliahan, menginput nilai, serta mengunggah dan memverifikasi arsip scan fisik. | Pengguna tunggal yang memiliki akses penuh (*Superuser/Admin*) ke seluruh fitur aplikasi. |
| **Dosen (PJMK, Pengampu, Penguji)** *(External Stakeholder)* | Tenaga pendidik yang menerima dokumen fisik (DHK/DHU) dari Admin, memimpin perkuliahan/ujian, menandatangani presensi basah, dan menyerahkan berkas nilai ke Admin. | Entitas data master dalam sistem; penerima dokumen cetak dan sumber berkas fisik bertanda tangan basah. |
| **Ketua Program Studi (KPS)** *(Beneficiary)* | Pimpinan prodi yang menerima laporan rekapitulasi perkuliahan dan kelengkapan arsip dokumen dari Administrator. | Penerima rekapitulasi laporan operasional perkuliahan semesteran yang dihasilkan oleh sistem. |

---

## 3. Functional Requirements

### Modul 1: Master Data
| ID | Fitur | Deskripsi |
|---|---|---|
| **FR-MD-001** | CRUD Program Studi | Sistem harus memungkinkan Admin untuk mengelola data Program Studi (Kode, Nama, Jenjang [PPDGS, S2, S3], Kapasitas). |
| **FR-MD-002** | CRUD Tahun Ajaran & Semester | Sistem memungkinkan manajemen Tahun Ajaran (misal 2026/2027), Tipe Semester (Ganjil/Genap/Antara), dan Status (Aktif/Nonaktif). Lebih dari 1 semester dapat berstatus Aktif secara bersamaan. |
| **FR-MD-003** | CRUD Mata Kuliah | Sistem harus bisa menambah, mengubah, dan menghapus Mata Kuliah (Kode Unik, Nama, relasi ke Program Studi). Kolom dan atribut SKS ditiadakan. |
| **FR-MD-004** | Manajemen Mahasiswa - Manual | Admin dapat mengelola data Mahasiswa secara individual (NIM unik, Nama, Angkatan, Prodi, Status [Aktif/Cuti/Lulus]). Kolom aksi difokuskan hanya tombol Ubah dan Hapus. |
| **FR-MD-005** | Manajemen Mahasiswa - Bulk Import | Admin dapat mengunduh *template* Excel/CSV, mengisi data, dan mengunggahnya (*bulk import*) dengan sistem memvalidasi duplikasi NIM. |
| **FR-MD-006** | Manajemen Dosen - Manual | Admin dapat mengelola data Dosen secara individual dengan atribut: NIP, Nama Dosen (lengkap beserta gelar), dan Departemen. Status kepegawaian ditiadakan. Kolom aksi hanya tombol Ubah (pop-up NIP, Nama, Departemen, Status Aktif/Tidak Aktif) dan Hapus. |
| **FR-MD-007** | Manajemen Dosen - Bulk Import | Admin dapat melakukan *bulk import* data dosen via Excel/CSV lengkap dengan *template* berisi kolom NIP, Nama, dan Departemen serta validasi duplikasi. |

### Modul 2: Manajemen Kelas & Penugasan Dosen
| ID | Fitur | Deskripsi |
|---|---|---|
| **FR-KL-001** | Pembuatan Kelas Berdasarkan Angkatan | Admin dapat membuat kelas baru dengan memilih Mata Kuliah, Program Studi, dan Semester terkait, serta memilih Tahun Angkatan dari dropdown wajib dengan opsi 2010–2040. Nama kelas dibuat otomatis dengan format `<jenjang> - <kode program studi> - <tahun angkatan>` (contoh: `S2 - MIKG - 2026`), diperbarui bila program studi atau tahun angkatan berubah, dan ditampilkan tanpa kode `KLS-` terpisah. |
| **FR-KL-002** | Plotting Mahasiswa Peserta | Admin dapat memasukkan mahasiswa ke dalam sebuah kelas menggunakan pop-up tambah peserta yang dilengkapi filter Program Studi dan Tahun Angkatan. |
| **FR-KL-003** | Penugasan Dosen (Pengampu = Penguji) | Admin dapat menetapkan dosen ke dalam kelas:<br>1. **PJMK**: Maksimal 1 orang per kelas, dipilih dengan filter Departemen.<br>2. **Dosen Pengampu**: Bisa lebih dari 1 orang, dipilih melalui pop-up dengan filter Departemen dan memiliki opsi hapus. Dosen pengampu otomatis bertindak sebagai dosen penguji (tidak ada daftar terpisah penguji). |
| **FR-KL-004** | Dashboard & Rincian Kelas | Sistem menyediakan tampilan ringkasan kelas dan rincian kelas: menampilkan Dosen PJMK dan seluruh tim dosen pengampu, status arsip hanya DHK dan DHUN, serta tombol dokumen operasional DHK dan DHUN. |

### Modul 3: Operasional Perkuliahan & Evaluasi
| ID | Fitur | Deskripsi |
|---|---|---|
| **FR-OP-001** | Export Daftar Hadir Kuliah (DHK) | Kelas, mata kuliah, dan semester mengikuti rincian kelas yang sedang dibuka; filter untuk data tersebut tidak ditampilkan. Admin memilih format PDF atau Excel (.xlsx) pada header pratinjau yang langsung tampil, lalu dapat mencetak melalui tombol **Print** atau mengunduh melalui **Unduh Dokumen** yang sejajar. Halaman tidak menampilkan ringkasan berkas ekspor atau pilihan ukuran kertas. Dokumen memuat tabel pertemuan 1 hingga 16 dengan kolom tanda tangan mahasiswa dan dosen pengampu. |
| **FR-OP-002** | Export Daftar Hadir Ujian dan Nilai (DHUN) | Kelas, mata kuliah, dan semester mengikuti rincian kelas yang sedang dibuka tanpa kontrol filter. Admin memilih jenis ujian dan format PDF atau Excel (.xlsx) pada header pratinjau yang langsung tampil, lalu dapat mencetak melalui tombol **Print** atau mengunduh melalui **Unduh Dokumen** yang sejajar. Halaman tidak menampilkan Ringkasan Berkas Ekspor atau pilihan ukuran kertas. Dokumen memadukan presensi ujian dengan nilai akhir angka dan huruf. |
| **FR-OP-003** | Input Nilai Angka atau Huruf | Pada tab Input Nilai, Admin memilih metode input **Nilai angka** (0–100) atau **Nilai huruf** (A/B+/B/C+/C/D/E). Nilai angka dikonversi otomatis ke huruf sesuai BR-005; nilai huruf dapat dipilih langsung dan tidak dikonversi balik ke angka. Metode berlaku pada baris yang diubah saja, sehingga nilai tersimpan lain tidak berubah. Perubahan disimpan melalui satu tombol **Simpan nilai** di bagian atas tabel. |
| **FR-OP-004** | Ekspor Formulir Nilai dari Input Nilai | Pratinjau formulir terisi langsung tampil pada tab Input Nilai dan memakai kelas, mata kuliah, serta semester dari detail kelas tanpa filter tambahan. Admin dapat mencetak atau mengunduh PDF/Excel (.xlsx) melalui tombol Print dan Unduh Dokumen yang sejajar di atas pratinjau. Ekspor memuat nilai terbaru; nilai angka ditampilkan sebagai — bila nilai tersebut diinput langsung sebagai huruf. Tidak ada menu atau halaman formulir terpisah, pilihan ukuran kertas, formulir kosong, atau dokumen gabungan. |

### Modul 4: Pelaporan & Digitalisasi Berkas
| ID | Fitur | Deskripsi |
|---|---|---|
| **FR-AR-001** | Pengelolaan Arsip DHK & DHUN | Halaman Arsip menampilkan ringkasan kelengkapan dan tabel status per kelas dengan tautan ke riwayat. Unggah DHK/DHUN dilakukan dari tab Arsip pada detail kelas yang sedang dibuka. Format PDF/JPG/JPEG/PNG, maksimal 5 MB per berkas. |
| **FR-AR-002** | Riwayat Unggahan per Kelas | Setiap unggahan DHK atau DHUN menjadi record baru. Tab Arsip Digital pada detail kelas hanya menampilkan dokumen kelas tersebut, diurutkan dari unggahan terbaru, termasuk beberapa dokumen untuk jenis yang sama. Unggah ulang menambah versi baru dan mempertahankan unggahan terdahulu. |
| **FR-AR-003** | Status dan Pengelolaan Arsip | Status **Sudah unggah** atau **Menunggu** dihitung per jenis dokumen dari ada/tidaknya riwayat unggahan. Menu Arsip global bersifat hanya lihat; pratinjau, unggah, dan hapus per record tersedia melalui riwayat pada detail kelas. Rekap memakai status dokumen yang masih tersimpan. |
| **FR-AR-004** | Dashboard & Rekapitulasi Kelengkapan Arsip | Halaman Arsip menampilkan kelengkapan DHK dan DHUN dengan filter program studi dan semester serta ekspor rekap. Menu Arsip ditempatkan setelah Workspace. |

---

## 4. Non-Functional Requirements

- **Performance**: Waktu respons aplikasi (Response Time) maksimal 2 detik untuk transaksi standar (CRUD). *Query export/report* maksimal 5 detik. Mendukung setidaknya 200 *concurrent users*.
- **Security**:
  - Autentikasi aman terenkripsi (Supabase Auth).
  - Implementasi RLS (*Row Level Security*) di PostgreSQL agar setiap pengguna hanya bisa mengakses data yang sesuai perannya.
  - Validasi ketat pada saat *upload* arsip (*MIME type check* & pembatasan ukuran).
- **Usability**: Tampilan harus *responsive*, dapat diakses dengan baik melalui layar *desktop* maupun tablet. Antarmuka yang bersih (*clean UI*) dan aksesibel.
- **Reliability**: Sistem memiliki mekanisme cadangan (*backup*) database harian melalui fitur Supabase. Terdapat *Graceful Error Handling* jika terjadi kendala pada server/jaringan tanpa *crashing* *frontend*.
- **Scalability**: Arsitektur Next.js + Supabase harus mendukung peningkatan *storage* untuk arsip secara mulus (menggunakan Supabase Storage/S3).

---

## 5. Role & Permission Matrix

Sistem ini didesain dengan arsitektur **Single Primary Role / Admin-Centric**, di mana seluruh operasional sistem dijalankan secara terpusat oleh **Administrator Akademik FKG**. Dosen dan KPS merupakan entitas data dan pemangku kepentingan eksternal yang menerima output dokumen cetak (DHK/DHU/Rekap Nilai) atau menyerahkan dokumen fisik bertanda tangan basah ke Admin.

| Modul / Fitur | Hak Akses Administrator Akademik FKG | Keterangan Operasional |
|---|:---:|---|
| **Login & Dashboard Utama** | ✅ Full Access | Melihat ringkasan kelas aktif, statistik mahasiswa/dosen, dan status arsip. |
| **CRUD Master Data** (Prodi, Semester, Matkul, Mahasiswa, Dosen) | ✅ Full Access | Tambah/ubah/hapus data master serta Bulk Import via Excel/CSV. |
| **Membuat Kelas & Plotting** | ✅ Full Access | Mengatur kelas, menugaskan PJMK, Pengampu, Penguji, dan plotting peserta kelas. |
| **Akses Detail Kelas** | ✅ Full Access | Mengakses seluruh kelas di seluruh program studi (PPDGS, S2, S3). |
| **Export Dokumen Cetak** (DHK, DHU, Form Nilai) | ✅ Full Access | DHK, DHUN, dan Input Nilai mengikuti kelas yang sedang dibuka tanpa filter kelas, mata kuliah, atau semester; format ekspor tetap dapat dipilih. |
| **Input Nilai Mahasiswa** | ✅ Full Access | Mengelola nilai mahasiswa pada kelas yang sedang dibuka tanpa filter kelas, semester, atau mata kuliah; memilih input angka dengan konversi otomatis atau input huruf langsung. |
| **Upload Arsip Scan Dokumen** | ✅ Full Access | Mengunggah scan berkas fisik bertanda tangan basah (DHK, DHU, Lembar Nilai). |
| **Verifikasi Status Arsip** | ✅ Full Access | Memeriksa keabsahan dan kejelasan berkas scan fisik serta mengubah status menjadi Verified. |
| **Dashboard Kelengkapan Arsip & Laporan** | ✅ Full Access | Memantau persentase kelengkapan berkas per prodi dan mengekspor rekapitulasi. |

---

## 6. Business Rules

| Kode | Aturan Bisnis |
|---|---|
| **BR-001** | NIM (Nomor Induk Mahasiswa) di dalam sistem bersifat unik secara global (tidak boleh ganda). |
| **BR-002** | NIDN atau NIP Dosen di dalam sistem bersifat unik. |
| **BR-003** | Hanya diperbolehkan ada 1 (satu) semester yang berstatus "Aktif" pada satu waktu tertentu. |
| **BR-004** | Dalam 1 kelas yang sama, hanya diperbolehkan terdapat 1 (satu) Dosen PJMK. |
| **BR-005** | Konversi nilai angka ke huruf mengikuti standar berikut:<br>- **A** ≥ 85<br>- **B+** ≥ 75 dan < 85<br>- **B** ≥ 65 dan < 75<br>- **C+** ≥ 55 dan < 65<br>- **C** ≥ 45 dan < 55<br>- **D** ≥ 35 dan < 45<br>- **E** < 35<br>Nilai huruf juga dapat dipilih langsung dengan skala A/B+/B/C+/C/D/E. Input langsung huruf tidak menghasilkan nilai angka; kolom angka pada rekap ditampilkan sebagai —. Metode hanya berubah untuk baris yang diubah.
| **BR-006** | Setiap unggahan DHK atau DHUN menjadi record historis baru. Satu kelas dapat memiliki beberapa record untuk jenis yang sama; mengunggah versi baru mempertahankan record sebelumnya, dan menghapus satu record tidak menghapus record lainnya. |
| **BR-007** | File arsip DHK/DHUN dibatasi maksimal 5 MB dan hanya menerima format `.pdf`, `.jpg`, `.jpeg`, atau `.png`. |

---

## 7. User Stories

Daftar cerita pengguna ada di [USER_STORIES.md](USER_STORIES.md). Kriteria penerimaan dipisahkan ke [ACCEPTANCE_CRITERIA.md](ACCEPTANCE_CRITERIA.md).

---
## 8. Wireframe Description / UI Flow

**Navigasi Utama (Sidebar), dari atas ke bawah:**
- **Workspace:** Dashboard dan Manajemen Kelas.
- **Arsip:** Satu menu **Arsip** untuk melihat status dokumen dan ringkasan kelengkapan, ditempatkan setelah Workspace.
- **Data Master:** Program Studi, Tahun Ajaran & Semester, Mata Kuliah, Mahasiswa, dan Dosen.
- **Pengaturan:** Pengaturan sistem, ditempatkan paling akhir sebelum area profil.

DHK, DHUN, Input Nilai, dan Arsip tersedia sebagai tab rincian kelas. Menu Arsip global menampilkan status dokumen dan ringkasan kelengkapan pada satu halaman. Tab Arsip di detail kelas menampilkan serta mengelola riwayat kelas yang sedang dibuka.

**Layout Halaman Kunci:**
- **Dashboard Admin:** Menampilkan *Summary Cards* (Jumlah Prodi, Total Kelas Aktif, Mahasiswa Aktif). Di bawahnya terdapat Grafik *Pie Chart* Status Kelengkapan Arsip (Verified, Uploaded, Rejected, Pending) per Semester Aktif.
- **Daftar Kelas:** Tabel dengan filter Prodi dan Semester. Kolom berisi: Kode Kelas, Matkul, Prodi, PJMK, Jml Mahasiswa, Aksi (Detail).
- **Detail Kelas:**
  - *Tab Info: Informasi umum kelas dan mata kuliah.*
  - *Tab Mahasiswa: CRUD peserta kelas.*
  - *Tab Dosen: PJMK dan tim dosen pengampu.*
  - *Tab Daftar Hadir Kuliah: Ekspor DHK.*
  - *Tab Daftar Hadir Ujian dan Nilai: Ekspor DHUN.*
  - *Tab Input Nilai: Tabel nilai sesuai kelas yang sedang dibuka tanpa filter; admin memilih input angka atau huruf, dan pratinjau Formulir Nilai langsung tampil dengan tombol Print dan Unduh Dokumen.*
  - *Tab Arsip Digital: Unggah dan lacak arsip DHK/DHUN.*
- **Verifikasi Arsip (Admin Only):** Tabel berisi daftar antrean arsip dengan status "Uploaded". Tersedia tombol *View Document* (modal/lightbox PDF preview), dan tombol *Approve* (Verify) atau *Reject* (dengan form modal input alasan reject).

---

## 9. Assumptions & Constraints

**Asumsi:**
- Fakultas telah memiliki PC/Laptop dan perangkat cetak yang memadai bagi Admin.
- Proses tanda tangan dokumen fisik di lingkungan universitas masih diwajibkan oleh rektorat/fakultas (belum sepenuhnya pindah ke *digital signature*/TTE untuk keperluan audit fisik).

**Batasan Teknis (Constraints):**
- Penggunaan teknologi diwajibkan dengan ekosistem React (Next.js) pada *frontend* dan Supabase (PostgreSQL + Auth + Storage) sebagai *Backend-as-a-Service*.
- Arsip *scan* akan banyak memakan *storage*; sehingga Supabase Storage perlu dipantau *usage limit*-nya atau diekstensikan ke AWS S3 bucket.

**Dependensi:**
- Kesiapan dan validitas ketersediaan data master (kurikulum/mata kuliah terbaru) dari pihak fakultas sebelum sistem dirilis (Go-Live).

---

## 10. Glossary

- **PRD**: Product Requirements Document
- **NEXT**: Sistem Manajemen Operasional Akademik Fakultas Kedokteran Gigi.
- **PPDGS**: Program Pendidikan Dokter Gigi Spesialis.
- **PJMK**: Penanggung Jawab Mata Kuliah (Dosen ketua kordinator kelas).
- **DHK**: Daftar Hadir Kuliah (Presensi perkuliahan mahasiswa dan dosen).
- **DHU**: Daftar Hadir Ujian (Presensi saat pelaksanaan UTS/UAS).
- **KPS**: Ketua Program Studi.
- **RLS**: Row Level Security (Fitur keamanan basis data PostgreSQL untuk mengontrol akses baca/tulis baris tabel berdasarkan profil user).

---

## 11. Revision History

| Versi | Tanggal | Deskripsi Perubahan | Penulis |
|---|---|---|---|
| 1.0 | 09 Sep 2026 | Draft awal rilis dokumen PRD NEXT. | Technical Writer |
| 1.1 | 09 Sep 2026 | Penyesuaian target pengguna menjadi berfokus tunggal pada Administrator Akademik FKG (*Admin-Centric System*). | Senior Full-Stack Architect |
| 1.2 | 11 Sep 2026 | Perubahan penamaan sistem menjadi NEXT. | Senior Full-Stack Architect |
| 1.3 | 27 Sep 2026 | Pelengkapan user stories dan acceptance criteria per alur; penambahan status arsip Rejected. | Codex |
| 1.4 | 27 Sep 2026 | Pemisahan user stories dan acceptance criteria ke dokumen pendamping. | Codex |
| 1.5 | 27 Sep 2026 | Pemisahan cerita pengguna dan kriteria penerimaan menjadi dua dokumen berbahasa Indonesia. | Codex |

---
*Dokumen ini merupakan panduan spesifikasi produk yang dapat diperbarui seiring berjalannya proses iterasi pengembangan perangkat lunak.*
