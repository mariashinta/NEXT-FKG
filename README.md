# NEXT — Sistem Manajemen Operasional Akademik Pascasarjana & Spesialis Kedokteran Gigi

[![Next.js](https://img.shields.io/badge/Next.js-14%2B-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5%2B-blue?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3%2B-38bdf8?style=flat-square&logo=tailwind-css)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%2015%2B-3ecf8e?style=flat-square&logo=supabase)](https://supabase.com/)
[![Runtime](https://img.shields.io/badge/Runtime-Bun-f472b6?style=flat-square&logo=bun)](https://bun.sh/)
[![Testing](https://img.shields.io/badge/Testing-Vitest%20%7C%20Playwright-yellow?style=flat-square)](https://vitest.dev/)

> **Sistem operasional terpusat untuk Fakultas Kedokteran Gigi (FKG)** pada 3 jenjang pendidikan lanjutan: **PPDGS** (Program Pendidikan Dokter Gigi Spesialis), **Magister (S2)**, dan **Doktoral (S3)**.

---

## Daftar Isi

1. [Ringkasan Proyek](#1-ringkasan-proyek)
2. [Fitur Utama](#2-fitur-utama)
3. [Aturan Bisnis Inti (Core Business Rules)](#3-aturan-bisnis-inti-core-business-rules)
4. [Tumpukan Teknologi (Tech Stack)](#4-tumpukan-teknologi-tech-stack)
5. [Arsitektur Sistem](#5-arsitektur-sistem)
6. [Skema Database & Relasi](#6-skema-database--relasi)
7. [Spesifikasi Dokumen Cetak & Impor Massal](#7-spesifikasi-dokumen-cetak--impor-massal)
8. [Struktur Direktori Proyek](#8-struktur-direktori-proyek)
9. [Panduan Instalasi & Setup](#9-panduan-instalasi--setup)
10. [Strategi Pengujian (Testing Strategy)](#10-strategi-pengujian-testing-strategy)
11. [Prototipe Interaktif](#11-prototipe-interaktif)
12. [Indeks Dokumentasi Proyek](#12-indeks-dokumentasi-proyek)

---

## 1. Ringkasan Proyek

Pengelolaan akademik di jenjang pascasarjana dan spesialis Fakultas Kedokteran Gigi (FKG) memiliki karakteristik khas dengan tingkat kompleksitas tinggi, antara lain penugasan dosen multi-peran (PJMK, Dosen Pengampu, Dosen Penguji), format presensi 16 kali pertemuan, evaluasi nilai berkala, serta keharusan legalitas arsip fisik yang bertanda tangan basah.

Aplikasi **NEXT** hadir sebagai sistem operasional terpusat yang mendigitalisasi dan mengotomatisasi alur kerja tersebut:
- **Pengguna Utama (Primary User):** **Administrator Akademik FKG** (Akses tunggal/Superuser). Dosen dan Mahasiswa berkedudukan sebagai *entitas data* terkelola di dalam sistem, bukan pengguna yang melakukan login mandiri.
- **Fokus Sistem:** Sentralisasi master data, plotting kelas dan penugasan dosen multi-role, pencetakan dokumen perkuliahan siap cetak (DHK, DHU, Lembar Nilai) standar A4/F4, input nilai angka atau huruf, serta repositori dan pelacakan verifikasi berkas scan fisik bertanda tangan basah.

---

## 2. Fitur Utama

Aplikasi NEXT terbagi menjadi 4 modul fungsional utama:

### 🏛️ Modul 1: Master Data
- **Program Studi:** Manajemen data prodi jenjang PPDGS, S2, dan S3 beserta kapasitas mahasiswa.
- **Tahun Ajaran & Semester:** Pengaturan tahun ajaran dan semester aktif. Sistem menjamin **hanya ada 1 semester aktif** dalam satu waktu secara atomik.
- **Mata Kuliah:** Manajemen kode mata kuliah unik, nama, SKS (1–12), dan relasi ke program studi.
- **Data Mahasiswa:** Pengelolaan profil mahasiswa individual serta **Bulk Import** massal via file Excel/CSV dengan validasi duplikasi NIM.
- **Data Dosen:** Pengelolaan profil dosen (NIDN/NIP unik, gelar, keahlian, status kepegawaian) serta **Bulk Import** massal via Excel/CSV.

### 👥 Modul 2: Manajemen Kelas & Penugasan Dosen
- **Pembuatan Kelas:** Pembuatan kelas per mata kuliah yang otomatis terikat ke semester aktif dan program studi terkait. Nama kelas dan angkatan dibentuk otomatis dengan format `jenjang - kode program studi - tahun angkatan` (contoh: `S2 - MIKG - 2026`; awalan jenjang yang berulang pada kode master tidak ditampilkan dua kali). Nama tersebut menjadi identitas kelas yang ditampilkan tanpa kode `KLS-` terpisah.
- **Plotting Mahasiswa Peserta:** Pendaftaran mahasiswa ke kelas menggunakan antarmuka multi-select dan pencarian kolektif.
- **Multi-Role Plotting Dosen:**
  - **PJMK (Penanggung Jawab Mata Kuliah):** Maksimal 1 orang per kelas.
  - **Dosen Pengampu:** Dapat lebih dari 1 orang per kelas.
  - **Dosen Penguji:** Dapat lebih dari 1 orang per kelas.
- **Dashboard Ringkasan Kelas:** Daftar seluruh kelas per semester dilengkapi informasi prodi, PJMK, kuota peserta, dan status arsip.

### 📋 Modul 3: Operasional Perkuliahan & Evaluasi
- **Export Daftar Hadir Kuliah (DHK):** Ekspor dokumen presensi 16 pertemuan untuk kelas yang sedang dibuka; data kelas, mata kuliah, dan semester terikat pada detail kelas. Admin hanya memilih format ekspor.
- **Export Daftar Hadir Ujian dan Nilai (DHUN):** Ekspor dokumen untuk kelas yang sedang dibuka tanpa filter kelas, mata kuliah, atau semester; admin memilih jenis ujian dan format ekspor.
- **Input & Formulir Nilai:** Pada tab Input Nilai di rincian kelas, admin memilih metode input angka (0–100) atau huruf (A/B+/B/C+/C/D/E). Input angka dikonversi otomatis ke huruf; input huruf disimpan langsung tanpa menebak nilai angka. Metode berlaku pada baris yang diubah, sedangkan nilai tersimpan lain tidak berubah. Pratinjau dan ekspor menampilkan nilai terbaru; kolom angka berisi tanda — untuk nilai yang diinput sebagai huruf.

### 🗄️ Modul 4: Repositori & Verifikasi Arsip Berkas
- **Unggah Arsip Scan Basah:** Menu Arsip global hanya menampilkan data. Unggah berkas DHK/DHUN bertanda tangan dari tab Arsip pada detail kelas (PDF/JPG/JPEG/PNG, maks. 5 MB); setiap unggahan disimpan sebagai riwayat baru.
- **Riwayat dan Status Arsip:** Tab kelas menampilkan berkas kelas itu saja, termasuk beberapa unggahan per jenis. Ringkasan global menghitung status DHK/DHUN dari riwayat yang masih tersimpan.
- **Alur Verifikasi Admin:** Pratinjau langsung dokumen unggahan, pemberian catatan/alasan revisi, dan validasi berkas.
- **Dashboard Rekapitulasi Arsip:** Statistik persentase kelengkapan berkas semesteran per program studi.

---

## 3. Aturan Bisnis Inti (Core Business Rules)

Seluruh logika sistem, antarmuka, dan skema database mengacu pada aturan bisnis berikut:

| ID | Nama Aturan | Deskripsi & Validasi |
|:---|:---|:---|
| **BR-001** | **Semester Aktif Tunggal** | Hanya boleh ada **1** semester berstatus aktif (`is_active = true`) dalam satu waktu di tabel `tahun_ajaran`. Mengaktifkan semester lain otomatis menonaktifkan semester sebelumnya via trigger database. |
| **BR-002** | **Batas 1 PJMK per Kelas** | Dalam satu kelas, peran `pjmk` maksimal hanya boleh dipegang oleh **1** orang dosen. Peran `pengampu` dan `penguji` boleh lebih dari 1 orang. |
| **BR-003** | **DHK 16 Pertemuan** | Daftar Hadir Kuliah (DHK) mencakup 16 kali pertemuan perkuliahan. |
| **BR-004** | **Rentang Nilai Angka** | Nilai angka evaluasi harus berada pada rentang valid `0.00` hingga `100.00`. |
| **BR-005** | **Standar Konversi Nilai Huruf & Bobot** | • **85.00 – 100.00** : `A` (Bobot 4.00)<br>• **75.00 – 84.99** : `B+` (Bobot 3.50)<br>• **65.00 – 74.99** : `B` (Bobot 3.00)<br>• **55.00 – 64.99** : `C+` (Bobot 2.50)<br>• **45.00 – 54.99** : `C` (Bobot 2.00)<br>• **35.00 – 44.99** : `D` (Bobot 1.00)<br>• **0.00 – 34.99** : `E` (Bobot 0.00)<br>Nilai huruf juga dapat diinput langsung; nilai angka tidak diturunkan dari huruf. |
| **BR-006** | **Riwayat dan Status Arsip** | Setiap unggahan DHK/DHUN menjadi record baru per kelas dan jenis dokumen. Ringkasan berstatus `Menunggu` jika tidak ada record tersimpan dan `Sudah Unggah` jika ada; unggahan versi baru tidak menghapus riwayat sebelumnya. |
| **BR-007** | **Validasi Berkas Unggahan** | Ukuran file maksimal **5 MB** dengan format berkas yang diizinkan hanya **PDF, JPG, JPEG, PNG**. |
| **BR-008** | **Standar Ukuran Cetak** | Seluruh dokumen cetak (DHK, DHU, Lembar Nilai) diformat siap cetak pada kertas standar **A4** (210×297 mm) atau **F4 / Folio** (215×330 mm) dengan margin standar 15 mm. |

---

## 4. Tumpukan Teknologi (Tech Stack)

| Kategori | Teknologi | Kegunaan |
|:---|:---|:---|
| **Runtime & Package Manager** | [Bun](https://bun.sh/) | Eksekusi JavaScript/TypeScript ultra-cepat dan package manager utama |
| **Fullstack Framework** | [Next.js 14+](https://nextjs.org/) | React Server Components, App Router, dan Server Actions |
| **Bahasa Pemrograman** | [TypeScript 5+](https://www.typescriptlang.org/) | Strict type-safety end-to-end dari database hingga antarmuka |
| **UI Library & Components** | [shadcn/ui](https://ui.shadcn.com/) / [Radix UI](https://www.radix-ui.com/) | Primitif komponen UI yang aksesibel, modular, dan modern |
| **Styling & Icons** | [Tailwind CSS](https://tailwindcss.com/) + [Lucide React](https://lucide.dev/) | Utility-first CSS, styling responsif & konsistensi icon library |
| **BaaS & Cloud Database** | [Supabase](https://supabase.com/) (PostgreSQL 15+) | Managed PostgreSQL, Database Triggers & Functions, Supabase Auth |
| **Object Storage** | [MinIO](https://min.io/) / [Supabase Storage](https://supabase.com/storage) | Penyimpanan berkas arsip fisik scan (DHK & DHUN) S3-compatible |
| **ORM & Data Layer** | [Drizzle ORM](https://orm.drizzle.team/) (`drizzle-orm`, `postgres`) | Type-safe relational queries, schema TypeScript, dan ACID database transactions |
| **Form & Validasi** | [React Hook Form](https://react-hook-form.com/) + [Zod](https://zod.dev/) | Validasi skema formulir ketat di sisi klien maupun Server Actions |
| **Data Tables & URL State** | [TanStack Table v8](https://tanstack.com/table/v8) + [nuqs](https://nuqs.47ng.com/) | Headless data table & URL search params synchronization |
| **Ekspor Dokumen & Data** | Native CSS Print (`@media print`), [`@react-pdf/renderer`](https://react-pdf.org/), [`exceljs`](https://github.com/exceljs/exceljs) | Layout cetak A4/F4 vektor tajam, unduh PDF instan, dan impor/ekspor Excel resmi |
| **Testing Suite** | [Vitest](https://vitest.dev/), [@testing-library/react](https://testing-library.com/), [Playwright](https://playwright.dev/) | Pengujian Unit, Integrasi komponen, dan End-to-End (E2E) browser |

---

## 5. Arsitektur Sistem

```mermaid
flowchart TD
    subgraph Client["Next.js Client Layer (Browser)"]
        UI["shadcn/ui + Tailwind CSS"]
        Forms["React Hook Form + Zod"]
        DataTable["TanStack Table v8 + nuqs"]
        ClientAuth["Supabase Browser Auth (@supabase/ssr)"]
    end

    subgraph Server["Next.js Server Layer (App Router & BFF)"]
        RSC["Server Components (Data Fetching)"]
        Actions["Server Actions (Mutasi & Transaksi ACID)"]
        Middleware["Next.js Middleware (Auth & Session Guard)"]
        Drizzle["Drizzle ORM (Type-Safe Query & Schema)"]
        StorageClient["Object Storage Client (@aws-sdk/client-s3)"]
    end

    subgraph Infrastructure["Infrastructure & Storage Layer"]
        AuthService["Supabase Auth (JWT & Cookie Session)"]
        Postgres[(PostgreSQL 15+\nTriggers, Pooler 6543)]
        ObjectStorage["MinIO / Supabase Storage\n(Bucket: arsip-bucket)"]
    end

    Client <-->|Server Actions / Server Fetch| Server
    Middleware <-->|Verify Session Cookie| AuthService
    Actions <-->|Relational Queries & db.transaction| Drizzle
    RSC <-->|Server Queries| Drizzle
    Drizzle <-->|Supavisor Pooler Port 6543| Postgres
    StorageClient <-->|Upload / Signed URL| ObjectStorage
    ClientAuth <-->|Login / Logout| AuthService
```

### Alur Keamanan & Autentikasi
1. Pengguna masuk melalui `/login` menggunakan kredensial email/password yang divalidasi oleh Supabase Auth.
2. Token sesi disimpan dalam `httpOnly` secure cookie via `@supabase/ssr`.
3. Middleware Next.js (`src/middleware.ts`) memproteksi seluruh rute internal (`/dashboard/*`, `/kelas/*`, `/master-data/*`, dll.). Akses tanpa sesi otomatis dialihkan ke halaman login.
4. Akses data di level database dilindungi oleh PostgreSQL Row Level Security (RLS).

---

## 6. Skema Database & Relasi

Database sistem NEXT menggunakan PostgreSQL 15+ dengan relasi ternormalisasi dan perlindungan integritas via Triggers & Constraints:

```mermaid
erDiagram
    profiles ||--o{ program_studi : "administers"
    program_studi ||--o{ mata_kuliah : "memiliki"
    program_studi ||--o{ mahasiswa : "menaungi"
    tahun_ajaran ||--o{ kelas : "berjalan_pada"
    mata_kuliah ||--o{ kelas : "menghasilkan"
    kelas ||--o{ kelas_mahasiswa : "diikuti"
    mahasiswa ||--o{ kelas_mahasiswa : "terdaftar"
    kelas ||--o{ kelas_dosen : "diampu"
    dosen ||--o{ kelas_dosen : "mengajar"
    kelas ||--o{ nilai : "dievaluasi"
    mahasiswa ||--o{ nilai : "menerima"
    kelas ||--o{ arsip_berkas : "diarsipkan"
```

### Tabel Utama:
- **`profiles`**: Menghubungkan ID pengguna dari `auth.users` Supabase dengan peran dan nama lengkap.
- **`program_studi`**: Data prodi jenjang PPDGS, S2, dan S3 (`kode`, `nama`, `jenjang`, `kapasitas_default`).
- **`tahun_ajaran`**: Periode akademik semester (`tahun_mulai`, `tahun_selesai`, `semester`, `is_active`).
- **`mata_kuliah`**: Master kurikulum (`kode`, `nama`, `sks`, `program_studi_id`).
- **`mahasiswa`**: Data peserta didik (`nim`, `nama`, `angkatan`, `program_studi_id`, `status`).
- **`dosen`**: Data tenaga pendidik (`nidn_nip`, `nama`, `gelar`, `status_kepegawaian`, `bidang_keahlian`).
- **`kelas`**: Entitas kelas semesteran (`nama_kelas` format jenjang - kode program studi - tahun angkatan, `tahun_angkatan`, `mata_kuliah_id`, `tahun_ajaran_id`, `kapasitas`).
- **`kelas_dosen`**: Penugasan dosen ke kelas dengan peran (`pjmk`, `pengampu`, `penguji`).
- **`kelas_mahasiswa`**: Plotting peserta kelas (`kelas_id`, `mahasiswa_id`).
- **`nilai`**: Nilai mahasiswa per kelas (`nilai_angka`, `nilai_huruf`, `metode_input`), dengan metode angka/huruf disimpan per mahasiswa.
- **`arsip_berkas`**: Repositori file scan fisik (`jenis_dokumen`: `dhk` / `dhu` / `nilai`, `file_url`, `status_dokumen`, `catatan_revisi`).

### Database Triggers & Automasi:
1. **`trg_single_active_semester`**: Menjamin atomisitas aturan BR-001 — pengaktifan satu semester otomatis mengubah semester lain menjadi nonaktif.
2. **`trg_single_pjmk_per_kelas`**: Mencegah lebih dari 1 dosen berstatus PJMK pada kelas yang sama (BR-002).
3. **`trg_calc_nilai_huruf`**: Menghitung nilai huruf dari nilai angka sesuai BR-005 untuk baris bermetode angka; baris bermetode huruf menyimpan huruf yang dipilih dan membiarkan nilai angka kosong.

---

## 7. Spesifikasi Dokumen Cetak & Impor Massal

### Dokumen Siap Cetak (A4 & F4)
Sesuai [Spesifikasi Dokumen Cetak](docs/templates/PRINT_TEMPLATES_SPECIFICATION.md):
- **Daftar Hadir Kuliah (DHK):** Orientasi **Landscape**, memuat kop resmi universitas/fakultas, identitas kelas, tabel presensi 16 kolom sesi perkuliahan, persentase kehadiran, kolom tanda tangan dosen pengampu per sesi, dan blok tanda tangan pengesahan PJMK.
- **Daftar Hadir Ujian (DHU):** Orientasi **Portrait**, memuat daftar mahasiswa peserta, kolom tanda tangan kehadiran ujian, dan blok tanda tangan pengawas/penguji.
- **Formulir Nilai Terisi:** Orientasi **Portrait**, langsung tampil di tab Input Nilai sesuai detail kelas tanpa filter tambahan dan tombol Print serta Unduh Dokumen di atas pratinjau.

### Impor Massal Data (XLSX / CSV)
Sesuai [Spesifikasi Template Impor](docs/templates/IMPORT_TEMPLATES_SPECIFICATION.md):
- **Impor Mahasiswa:** Format kolom `NIM` (wajib, unik), `Nama Mahasiswa` (wajib), `Kode Program Studi` (wajib, terdaftar), `Angkatan` (wajib, YYYY), `Status` (`aktif`, `cuti`, `lulus`).
- **Impor Dosen:** Format kolom `NIDN/NIP` (wajib, unik), `Nama Dosen` (wajib), `Gelar` (wajib), `Status Kepegawaian` (`PNS`, `non_PNS`, `kontrak`), `Keahlian` (opsional).
- **Penanganan Kesalahan Parsial:** Sistem memproses baris yang valid dan menyajikan laporan rincian nomor baris serta penyebab kegagalan bagi baris yang tidak lolos validasi.

---

## 8. Struktur Direktori Proyek

```text
NEXT-FKG/
├── dist/                          # Prototipe UI interaktif (HTML/CSS/JS siap pakai)
│   ├── assets/                    # Styling sistem & skrip interaktif prototipe
│   ├── screens/                   # Halaman-halaman antarmuka operasional (19 screens)
│   └── index.html                 # Pintu masuk prototipe (Dashboard interaktif)
├── docs/                          # Dokumentasi spesifikasi lengkap proyek
│   ├── README.md                  # Indeks utama navigasi dokumentasi
│   ├── requirements/              # Spesifikasi kebutuhan (PRD, User Stories, AC)
│   │   ├── PRD.md
│   │   ├── USER_STORIES.md
│   │   └── ACCEPTANCE_CRITERIA.md
│   ├── architecture/              # Arsitektur sistem, database DDL, & API
│   │   ├── ARCHITECTURE.md
│   │   ├── DATABASE_SCHEMA.md
│   │   └── API_SPECIFICATION.md
│   ├── tasks/                     # Backlog tugas & rincian per nomor AC
│   │   ├── TASKS_BACKEND_FRONTEND.md
│   │   └── TASKS_AC_BREAKDOWN.md
│   ├── design/                    # Panduan desain & UI/UX specification
│   │   └── UI_UX_SPECIFICATION.md
│   ├── templates/                 # Format templat cetak & impor massal
│   │   ├── PRINT_TEMPLATES_SPECIFICATION.md
│   │   └── IMPORT_TEMPLATES_SPECIFICATION.md
│   └── guides/                    # Panduan setup lokal & strategi pengujian
│       ├── SETUP_GUIDE.md
│       └── TESTING_STRATEGY.md
├── scripts/                       # Skrip SQL untuk migrasi pangkalan data
│   ├── schema.sql                 # DDL pangkalan data, enum, dan trigger lengkap
│   └── seed.sql                   # Data awal (Prodi, Semester, Mahasiswa, Dosen, Kelas)
├── src/                           # Source code Next.js App Router (saat implementasi)
│   ├── app/                       # Routing (auth, dashboard, master-data, kelas, arsip)
│   ├── components/                # UI components (shadcn/ui, tables, forms, modals)
│   ├── lib/                       # Supabase client/server helper & utility functions
│   └── types/                     # Definisi tipe TypeScript
├── CLAUDE.md                      # Panduan koding standar, aturan bisnis, dan alur AI
└── README.md                      # Dokumentasi utama proyek
```

---

## 9. Panduan Instalasi & Setup

Ikuti langkah-langkah di bawah ini untuk menginisialisasi dan menjalankan lingkungan pengembangan lokal:

### 1. Prasyarat Sistem
- **Node.js** v18.17+ atau lebih baru.
- **Bun** runtime & package manager ([https://bun.sh](https://bun.sh)).
- Akun atau instance lokal **Supabase** ([https://supabase.com](https://supabase.com)).

### 2. Kloning Repositori & Instalasi Dependensi
```bash
git clone https://github.com/mariashinta/NEXT-FKG.git
cd NEXT-FKG

# Instal paket dependensi menggunakan Bun
bun install
```

### 3. Konfigurasi Environment Variables
Salin template konfigurasi ke `.env.local` pada direktori root:
```bash
cp .env.example .env.local
```
Sesuaikan nilai variabel berikut dengan kredensial proyek Supabase Anda:
```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-supabase-project-id>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-supabase-anon-key>
```

### 4. Eksekusi Skema Database & Data Awal
1. Buka **SQL Editor** pada Dashboard proyek Supabase Anda.
2. Jalankan skrip DDL skema: [`scripts/schema.sql`](scripts/schema.sql).
3. Jalankan skrip data awal (seed): [`scripts/seed.sql`](scripts/seed.sql).

### 5. Konfigurasi Object Storage (MinIO / Supabase Storage)

#### Opsi A: MinIO (Rekomendasi On-Premise / Dev)
1. Jalankan layanan MinIO menggunakan Docker Compose:
   ```bash
   docker compose up -d
   ```
2. Container `minio-init` akan secara otomatis membuat bucket privat `arsip-bucket`.
3. Akses MinIO Web Console di [http://localhost:9001](http://localhost:9001) (User: `minioadmin`, Password: `miniopassword`).

#### Opsi B: Supabase Storage (Alternatif Full-Cloud)
1. Buka menu **Storage** pada Dashboard Supabase.
2. Buat Bucket baru bernama `arsip-bucket` dengan status **Private**.
3. Tambahkan Storage Policy agar pengguna terautentikasi (Administrator) memiliki akses `SELECT`, `INSERT`, `UPDATE`, dan `DELETE`.

### 6. Pembuatan Pengguna Administrator Awal
1. Pada menu **Authentication > Users** di Supabase, buat pengguna baru (misal: `admin@fkg.ac.id`).
2. Masukkan ID pengguna (UUID) hasil pembuatan ke tabel `profiles`:
```sql
INSERT INTO profiles (id, full_name, email, role)
VALUES ('<UUID-DARI-AUTH-USERS>', 'Administrator Akademik FKG', 'admin@fkg.ac.id', 'admin');
```

### 7. Menjalankan Server Development
```bash
bun run dev
```
Akses aplikasi melalui browser pada alamat [http://localhost:3000](http://localhost:3000).

---

## 10. Strategi Pengujian (Testing Strategy)

Proyek NEXT mewajibkan pendekatan **Test-Driven Development (TDD)** untuk menjamin akurasi logika bisnis kritis dan keandalan sistem tanpa regresi:

### 1. Unit & Integration Testing (Vitest)
Digunakan untuk menguji fungsi utilitas independen, konversi nilai otomatis (BR-005), validasi berkas unggahan (BR-007), serta komponen form:
```bash
# Menjalankan seluruh pengujian unit & integrasi
bun test
```

### 2. End-to-End Testing (Playwright)
Digunakan untuk menguji alur kerja lengkap administrator dari login, manajemen data master, plotting kelas, hingga pengunggahan arsip berkas:
```bash
# Menjalankan pengujian E2E headless
bun x playwright test
```

---

## 11. Prototipe Interaktif

Repositori ini menyertakan prototipe antarmuka interaktif siap pakai di direktori [`dist/`](dist/). Prototipe mencakup seluruh alur layar sesuai spesifikasi UI/UX:

Pada prototipe, DHK, DHUN, Input Nilai (termasuk pilihan metode angka/huruf, pratinjau dan ekspor Formulir Nilai), serta Arsip tersedia sebagai tab pada rincian kelas. Menu **Arsip** di grup Workspace menampilkan ringkasan kelengkapan dan satu tabel status DHK/DHUN dengan filter, ekspor CSV, dan tautan riwayat per kelas. Unggah dan pengelolaan arsip dilakukan dari tab Arsip pada rincian kelas. Unggahan baru menjadi record historis; beberapa berkas DHK maupun DHUN dapat tersimpan pada kelas yang sama. Urutan sidebar diakhiri dengan Data Master lalu Pengaturan.

| Layar Operasional | Tautan Berkas Prototipe | Deskripsi |
|:---|:---|:---|
| **Dashboard Utama** | [`dist/index.html`](dist/index.html) | Ringkasan statistik dan arsip, serta akses cepat DHK, DHUN, Input Nilai, dan Riwayat Arsip Kelas dengan filter semester, program studi, dan mata kuliah serta dropdown kelas yang bisa dicari |
| **Manajemen Kelas** | [`dist/screens/kelas.html`](dist/screens/kelas.html) | Daftar kelas semesteran, filter prodi, dan status dokumen |
| **Rincian Kelas** | [`dist/screens/kelas-detail.html`](dist/screens/kelas-detail.html) | Tab Info, Mahasiswa, Dosen, DHK, DHUN, Input Nilai, dan Arsip Digital |
| **Plotting Peserta** | [`dist/screens/peserta-kelas.html`](dist/screens/peserta-kelas.html) | Antarmuka penambahan dan pencarian peserta kelas |
| **Penugasan Dosen** | [`dist/screens/penugasan-dosen.html`](dist/screens/penugasan-dosen.html) | Plotting dosen PJMK, Pengampu, dan Penguji |
| **Daftar Hadir Kuliah (DHK)** | [`dist/screens/presensi-dhk.html`](dist/screens/presensi-dhk.html) | Submenu rincian kelas; kelas/mata kuliah/semester terikat, hanya format ekspor yang dipilih |
| **Daftar Hadir Ujian dan Nilai (DHUN)** | [`dist/screens/presensi-dhu.html`](dist/screens/presensi-dhu.html) | Submenu rincian kelas; kelas/mata kuliah/semester terikat, admin memilih jenis ujian dan format |
| **Input Nilai** | [`dist/screens/nilai.html`](dist/screens/nilai.html) | Submenu rincian kelas dengan pilihan input angka/huruf per baris yang diubah; satu tombol Simpan nilai dan pratinjau langsung dengan tombol Print dan Unduh Dokumen |
| **Arsip Digital** | [`dist/screens/arsip.html`](dist/screens/arsip.html) | Ringkasan kelengkapan, filter, ekspor rekap CSV, dan riwayat unggahan per kelas |
| **Riwayat Arsip Kelas** | [`dist/screens/arsip-kelas.html`](dist/screens/arsip-kelas.html) | Tab rincian yang menampilkan semua dokumen DHK/DHUN yang pernah diunggah untuk kelas aktif; unggahan baru ditambahkan sebagai riwayat |
| **Verifikasi Arsip** | [`dist/screens/verifikasi-arsip.html`](dist/screens/verifikasi-arsip.html) | Pratinjau berkas, input catatan revisi, dan keputusan verifikasi |
| **Master Program Studi** | [`dist/screens/program-studi.html`](dist/screens/program-studi.html) | Kelola data prodi PPDGS, S2, dan S3 |
| **Master Semester** | [`dist/screens/semester.html`](dist/screens/semester.html) | Kelola tahun ajaran & pengaktifan semester tunggal |
| **Master Mata Kuliah** | [`dist/screens/mata-kuliah.html`](dist/screens/mata-kuliah.html) | Kelola kurikulum mata kuliah dan bobot SKS |
| **Master Mahasiswa** | [`dist/screens/mahasiswa.html`](dist/screens/mahasiswa.html) | Kelola biodata mahasiswa & status akademik |
| **Master Dosen** | [`dist/screens/dosen.html`](dist/screens/dosen.html) | Kelola direktori dosen, NIDN/NIP, dan keahlian |
| **Impor Mahasiswa** | [`dist/screens/impor-mahasiswa.html`](dist/screens/impor-mahasiswa.html) | Bulk import mahasiswa via template Excel/CSV |
| **Impor Dosen** | [`dist/screens/impor-dosen.html`](dist/screens/impor-dosen.html) | Bulk import dosen via template Excel/CSV |

> **Cara Membuka Prototipe:** Buka langsung file `dist/index.html` menggunakan peramban web (Chrome, Firefox, Safari, atau Edge) atau gunakan ekstensi live server.

---

## 12. Indeks Dokumentasi Proyek

Untuk rincian teknis, fungsional, dan arsitektural yang lebih mendalam, silakan merujuk pada dokumen-dokumen resmi berikut:

| Dokumen | Lokasi Berkas | Deskripsi Isi |
|:---|:---|:---|
| **Coding Standards** | [`CLAUDE.md`](CLAUDE.md) | Panduan standar koding, arsitektur, konvensi penamaan, dan protokol AI agent |
| **Indeks Dokumentasi** | [`docs/README.md`](docs/README.md) | Indeks navigasi seluruh berkas dokumentasi spesifikasi dan panduan |
| **PRD** | [`docs/requirements/PRD.md`](docs/requirements/PRD.md) | Product Requirements Document: visi produk, persona, cakupan sistem, dan NFR |
| **Arsitektur Sistem** | [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md) | Arsitektur fullstack, auth flow, upload flow, state management, dan deployment |
| **Skema Database** | [`docs/architecture/DATABASE_SCHEMA.md`](docs/architecture/DATABASE_SCHEMA.md) | DDL tables, enum, trigger rules, functions, index, dan kebijakan RLS Supabase |
| **Spesifikasi API** | [`docs/architecture/API_SPECIFICATION.md`](docs/architecture/API_SPECIFICATION.md) | Kontrak endpoint, PostgREST SDK client, dan Next.js Server Actions |
| **Kriteria Penerimaan** | [`docs/requirements/ACCEPTANCE_CRITERIA.md`](docs/requirements/ACCEPTANCE_CRITERIA.md) | Daftar Acceptance Criteria (AC) teruji untuk setiap user story |
| **Daftar Tugas BE & FE** | [`docs/tasks/TASKS_BACKEND_FRONTEND.md`](docs/tasks/TASKS_BACKEND_FRONTEND.md) | Roadmap backlog tugas backend & frontend berurutan dengan relasi dependensi |
| **Rincian Tugas AC** | [`docs/tasks/TASKS_AC_BREAKDOWN.md`](docs/tasks/TASKS_AC_BREAKDOWN.md) | Pemecahan unit tugas atomik per nomor AC untuk GitHub Issue & Projects |
| **Cerita Pengguna** | [`docs/requirements/USER_STORIES.md`](docs/requirements/USER_STORIES.md) | Daftar User Stories lengkap dari sudut pandang Administrator Akademik |
| **Strategi Pengujian** | [`docs/guides/TESTING_STRATEGY.md`](docs/guides/TESTING_STRATEGY.md) | Standar implementasi TDD, unit test Vitest, mocking SDK, dan E2E Playwright |
| **Spesifikasi Dokumen Cetak** | [`docs/templates/PRINT_TEMPLATES_SPECIFICATION.md`](docs/templates/PRINT_TEMPLATES_SPECIFICATION.md) | Standar layout A4/F4 dokumen DHK (16 sesi), DHU, dan Formulir Nilai |
| **Spesifikasi Template Impor** | [`docs/templates/IMPORT_TEMPLATES_SPECIFICATION.md`](docs/templates/IMPORT_TEMPLATES_SPECIFICATION.md) | Spesifikasi kolom dan validasi berkas impor massal mahasiswa dan dosen |
| **Spesifikasi UI/UX** | [`docs/design/UI_UX_SPECIFICATION.md`](docs/design/UI_UX_SPECIFICATION.md) | Design token, palet warna, tipografi, grid system, dan komponen interaktif |
| **Panduan Setup** | [`docs/guides/SETUP_GUIDE.md`](docs/guides/SETUP_GUIDE.md) | Panduan langkah demi langkah inisialisasi lingkungan Next.js, Bun, dan Supabase |
| **Skrip DDL Database** | [`scripts/schema.sql`](scripts/schema.sql) | Berkas SQL pembuatan seluruh tabel, tipe data enum, fungsi, trigger, dan RLS |
| **Skrip Seed Data** | [`scripts/seed.sql`](scripts/seed.sql) | Berkas SQL inisialisasi data dummy untuk pengujian lokal |

---

## Kontribusi & Lisensi

Proyek ini dikembangkan untuk operasional akademik Fakultas Kedokteran Gigi (FKG). Seluruh kontribusi kode wajib mematuhi standar koding dan pengujian yang tercantum pada [`CLAUDE.md`](CLAUDE.md).
