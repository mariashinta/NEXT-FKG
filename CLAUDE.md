# NEXT Coding Standards & Project Guidelines

**Sistem Manajemen Operasional Akademik Pascasarjana & Spesialis Kedokteran Gigi (NEXT)**

**Version:** 1.1.0  
**Last Updated:** 2026-11-22  
**Architecture:** Next.js 16 App Router, module services, Supabase PostgreSQL/Auth, SeaweedFS S3 for local stacks

---

## Project Overview

Aplikasi **NEXT** adalah sistem operasional akademik terpusat untuk Fakultas Kedokteran Gigi (FKG) pada 3 jenjang pendidikan lanjutan: **PPDGS** (Program Pendidikan Dokter Gigi Spesialis), **Magister (S2)**, dan **Doktoral (S3)**.

- **Primary User:** **Administrator Akademik FKG** (Akses tunggal/Superuser). Dosen dan Mahasiswa adalah entitas data yang dikelola di dalam sistem, bukan pengguna yang melakukan login mandiri.
- **Fokus Utama:** Digitalisasi data master, plotting kelas dan penugasan dosen multi-role, pencetakan dokumen siap cetak (DHK, DHU, Lembar Nilai) standar A4/F4, input nilai angka atau huruf dengan konversi otomatis untuk input angka, serta repositori dan tracking verifikasi arsip berkas bertanda tangan basah.

---

## Project Configuration

| Setting                             | Value                                                          | Description                                                      |
| ----------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------- |
| **Language**                        | `TypeScript 6.x`                                               | Strict mode end-to-end type safety                               |
| **Runtime & Package Manager**       | `Node.js 24.x`, `Bun 1.4.x`                                    | Node untuk runtime aplikasi; Bun untuk package manager dan skrip |
| **Fullstack Framework**             | `Next.js 16`                                                   | App Router, Server Components & Server Actions                   |
| **UI Library & Components**         | `React 19`, `shadcn/ui`, `Radix UI`                            | Accessible modern component primitives                           |
| **Styling**                         | `Tailwind CSS`, `Lucide React`                                 | Utility-first styling & consistent icons                         |
| **BaaS & Cloud Database**           | `Supabase CLI 3.2.0`, `PostgreSQL 17`                          | Database lokal dan Supabase Auth                                 |
| **Object Storage**                  | `SeaweedFS 4.54` melalui antarmuka S3                          | Penyimpanan privat untuk berkas arsip                            |
| **ORM & Data Layer**                | `Drizzle ORM` (`drizzle-orm`, `postgres`, `drizzle-kit`)       | Type-safe queries, relational API, ACID transactions             |
| **Storage & BaaS Client Libraries** | `@aws-sdk/client-s3`, `@supabase/ssr`, `@supabase/supabase-js` | S3 client & cookie-based Supabase Auth session                   |
| **Forms & Validation**              | `React Hook Form`, `Zod`, `@hookform/resolvers`                | Strict client & server-side schema validation                    |
| **Data Tables & URL State**         | `TanStack Table v8`, `nuqs`                                    | Headless data table & URL search params synchronization          |
| **PDF & Print Processing**          | Native CSS Print (`@media print`), `@react-pdf/renderer`       | Layout cetak A4/F4 vektor & programmatic PDF download            |
| **Excel Processing**                | `exceljs`                                                      | Bulk import & styled export (kop surat, border, auto-width)      |
| **Testing Suite**                   | `Vitest`, `@testing-library/react`, `Playwright`               | Unit, integration & end-to-end testing                           |
| **Linting & Formatting**            | `oxlint` dengan plugin anti-slop, `oxfmt`                      | Kompleksitas siklomatik maksimum 10 dan konsistensi format       |

---

## Table of Contents

1. [Project Documentation Reference](#1-project-documentation-reference)
2. [Core Business Rules & Domain Logic](#2-core-business-rules--domain-logic)
3. [Project Structure](#3-project-structure)
4. [Naming Conventions](#4-naming-conventions)
5. [TypeScript Standards & Type Safety](#5-typescript-standards--type-safety)
6. [Backend & Data Access Patterns](#6-backend--data-access-patterns)
7. [Frontend & Component Patterns](#7-frontend--component-patterns)
8. [Database & Storage Patterns](#8-database--storage-patterns)
9. [Document Generation & Import Standards](#9-document-generation--import-standards)
10. [Testing Standards (MANDATORY TDD)](#10-testing-standards-mandatory-tdd)
11. [SOLID Principles](#11-solid-principles)
12. [Security Best Practices](#12-security-best-practices)
13. [Error Handling Guidelines](#13-error-handling-guidelines)
14. [Performance Guidelines](#14-performance-guidelines)
15. [Git Workflow & Quality Gates](#15-git-workflow--quality-gates)
16. [AI Agent Workflow ("No Code, No Problem")](#16-ai-agent-workflow-no-code-no-problem)
    - [16.0 TDD-First Principle (ABSOLUTE REQUIREMENT)](#160-tdd-first-principle-absolute-requirement)
    - [16.0.1 Zero-Impact Implementation (ABSOLUTE REQUIREMENT)](#1601-zero-impact-implementation-absolute-requirement)
    - [16.1 Pre-Implementation Codebase Exploration](#161-pre-implementation-codebase-exploration-mandatory)
    - [16.2 Task Planning & Breakdown](#162-task-planning-breaking-down-milestones-mandatory)
    - [16.4 Review Requirements (Score ≥ 9.5 to Merge)](#164-review-requirements-score-based-approval)
17. [Claude Code Configuration](#17-claude-code-configuration)

---

## 1. Project Documentation Reference

Seluruh implementasi fitur **WAJIB** merujuk pada spesifikasi aktif di direktori `docs/`. Perilaku fitur mengikuti dokumen bisnis; rancangan mengikuti spesifikasi teknis dan API. Kode, konfigurasi, dan hasil pengujian membuktikan status implementasi. Arsip menyimpan konteks historis.

Repo memiliki scaffold halaman, repository memori untuk operasi yang belum selesai, dan stack kerja/test lokal. Migrasi Drizzle mengatur profil Administrator, master data, kelas, peserta, dan penugasan. Backend CRUD Program Studi, Semester, dan Dosen memakai repository PostgreSQL dengan RLS serta tes stack; halaman CRUD dan entitas master lainnya masih scaffold. Backend login Supabase dan guard sesi tersedia. UI login dan alur bisnis Arsip belum terintegrasi.

| Dokumen                        | Lokasi                                                                                               | Kegunaan Utama                                                                  |
| ------------------------------ | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| **Indeks Dokumentasi**         | [docs/README.md](docs/README.md)                                                                     | Indeks utama navigasi seluruh berkas dokumentasi                                |
| **PRD**                        | [docs/requirements/PRD.md](docs/requirements/PRD.md)                                                 | Visi produk, persona, batasan modul, dan non-functional requirements            |
| **Cerita Pengguna**            | [docs/business/user-story.md](docs/business/user-story.md)                                           | Cerita pengguna dari sudut pandang Administrator Akademik FKG                   |
| **Kriteria Penerimaan**        | [docs/business/acceptance-criteria.md](docs/business/acceptance-criteria.md)                         | Indeks skenario Gherkin per sprint                                              |
| **Pembagian Sprint**           | [docs/business/sprint-breakdown.md](docs/business/sprint-breakdown.md)                               | Tujuan sprint dan cerita pengguna dalam cakupan                                 |
| **Arsitektur Sistem**          | [docs/technical-specs/_index.md](docs/technical-specs/_index.md)                                     | Diagram arsitektur, auth flow, upload flow, state management, direktori Next.js |
| **Skema Database**             | [docs/technical-specs/06-data-model.md](docs/technical-specs/06-data-model.md)                       | Skema relasi PostgreSQL, RLS policies, trigger rules, dan function database     |
| **Standar Coding**             | [docs/coding-standard/_index.md](docs/coding-standard/_index.md)                                     | Aturan coding bernomor dan batas enforcement                                    |
| **Checklist Review**           | [docs/code-review-checklist/_index.md](docs/code-review-checklist/_index.md)                         | Pemeriksaan PR dengan rujukan setiap aturan                                     |
| **Task Breakdown**             | [docs/task-breakdown/_index.md](docs/task-breakdown/_index.md)                                       | Kartu aktif dan prasyarat implementasi                                          |
| **Deployment Plan**            | [docs/deployment-plan/_index.md](docs/deployment-plan/_index.md)                                     | Stack layanan lokal dan gap operasi                                             |
| **Arsip**                      | [docs/archive/README.md](docs/archive/README.md)                                                     | Rancangan historis                                                              |
| **Spesifikasi API**            | [docs/api-specs/_index.md](docs/api-specs/_index.md)                                                 | Kontrak antarmuka modul, Server Actions, handler HTTP, dan status implementasi  |
| **UI/UX Spesifikasi**          | [docs/design/UI_UX_SPECIFICATION.md](docs/design/UI_UX_SPECIFICATION.md)                             | Palet warna, tipografi, desain halaman, dan layout responsif                    |
| **Spesifikasi Dokumen Cetak**  | [docs/templates/PRINT_TEMPLATES_SPECIFICATION.md](docs/templates/PRINT_TEMPLATES_SPECIFICATION.md)   | Layout cetak A4/F4 untuk DHK (16 sesi), DHU, dan Form Nilai                     |
| **Spesifikasi Template Impor** | [docs/templates/IMPORT_TEMPLATES_SPECIFICATION.md](docs/templates/IMPORT_TEMPLATES_SPECIFICATION.md) | Kolom wajib, validasi baris, dan penanganan bulk error XLSX/CSV                 |
| **Panduan Setup**              | [docs/guides/SETUP_GUIDE.md](docs/guides/SETUP_GUIDE.md)                                             | Menjalankan checkout, environment, layanan lokal, dan pemeriksaan               |
| **Strategi Pengujian**         | [docs/guides/TESTING_STRATEGY.md](docs/guides/TESTING_STRATEGY.md)                                   | Strategi Unit Test (Vitest), Integration, dan E2E (Playwright)                  |
| **SQL Awal (Referensi)**       | [scripts/schema.sql](scripts/schema.sql), [scripts/seed.sql](scripts/seed.sql)                       | Rancangan pemetaan awal; migrasi aktif ada di `src/server/db/migrations/`       |

---

## 2. Core Business Rules & Domain Logic

Aturan fitur dan ID AC mengikuti [dokumen bisnis](docs/business/user-story.md) dan [skenario per sprint](docs/business/acceptance-criteria.md). Model data target ada di [spesifikasi teknis](docs/technical-specs/06-data-model.md). Ringkasan untuk orientasi:

- Beberapa semester dapat aktif bersamaan.
- Mata kuliah tidak memiliki atribut SKS.
- Maksimal satu PJMK per kelas; tim pengampu juga bertindak sebagai penguji.
- DHK memuat 16 pertemuan. Nilai dapat diinput sebagai angka atau huruf tanpa konversi balik huruf ke angka.
- Arsip DHK/DHUN menyimpan riwayat unggahan per kelas; ringkasan memakai status Menunggu dan Sudah Unggah.
- Format, batas berkas, dan rincian ekspor mengikuti AC serta spesifikasi template terkait.

Jangan mengambil penomoran BR atau perilaku dari arsip untuk menggantikan AC aktif.

---

## 3. Project Structure

Struktur aktual memakai Next.js 16 App Router dan modul domain:

```text
NEXT-FKG/
├── docs/                       # Bisnis, spesifikasi, tugas, panduan, dan arsip
├── scripts/                    # Build, hooks, indeks AC, dan SQL awal
├── dist/                       # Referensi prototipe dan hosting statis
├── src/
│   ├── app/                    # Halaman scaffold dan handler HTTP
│   ├── modules/                # Service, types, schemas, repository, dan tes
│   ├── components/             # ScaffoldPage dan placeholder UI
│   └── server/                 # Konfigurasi, database, migrasi, seed, dan reset uji
├── test/                       # Unit, integrasi, e2e, dan fixture
│   └── stack/                  # Konfigurasi Supabase uji dan tes layanan nyata
├── tools/oxlint/               # Plugin lint proyek
├── supabase/config.toml        # Konfigurasi PostgreSQL dan Auth lokal
├── docker-compose.yml          # SeaweedFS profile work/test dengan volume terpisah
├── package.json
└── bun.lock
```

Penempatan tanggung jawab target mengikuti [struktur repositori](docs/technical-specs/03-repository-structure.md). Contoh kode pada bagian standar berikut menggambarkan pola implementasi; nama helper atau direktori dalam contoh tidak membuktikan bahwa implementasinya sudah tersedia. API Next.js harus diperiksa pada panduan lokal sesuai AGENTS.md.

---

## 4. Naming Conventions

Gunakan [standar penamaan](docs/coding-standard/02-naming.md) sebagai acuan. Berkas komponen dan berkas biasa memakai kebab-case, seperti `scaffold-page.tsx`; simbol komponen memakai PascalCase, seperti `ScaffoldPage`. Modul mempertahankan `service.ts`, `types.ts`, `schemas.ts`, `repository.ts`, dan `index.ts`. Nama khusus App Router mengikuti framework. Tabel dan kolom PostgreSQL mengikuti model data aktif, bukan contoh SQL historis.

---

## 5. TypeScript Standards & Type Safety

Ikuti [bahasa dan tipe](docs/coding-standard/01-language-and-types.md). Pertahankan `strict: true`; larang `any` dan non-null assertion. Validasi data yang belum dipercaya sebelum digunakan. Turunkan tipe input dari skema Zod dan nyatakan hasil fungsi publik melalui anotasi atau kontrak service. Gunakan literal union dan discriminated union sesuai domain.

Utamakan narrowing. Cast selain `as const` hanya diizinkan pada batas pustaka dengan invariant terverifikasi dan komentar `SAFETY:`. Cast berantai dilarang. Lint memeriksa bentuk tertentu, bukan membuktikan isi komentar aman.

---

## 6. Backend & Data Access Patterns

Ikuti [struktur dan batas modul](docs/coding-standard/03-structure-and-layering.md). Arah dependensi: app ke antarmuka publik modul, service, lalu repository/adapter. Server Components membaca melalui modul; Server Actions menangani mutasi form; Route Handlers melayani berkas dan operasi sistem. Tidak ada query akademik langsung dari UI atau handler. Impor lintas modul melalui entry point publik, bukan implementasi internal.

Target akses data memakai Drizzle dalam repository modul. Supabase Auth diakses melalui Identitas & Akses. Arsip menggunakan adapter S3 privat milik modul Arsip. Gunakan [transaksi dan konkurensi](docs/coding-standard/06-concurrency-and-transactions.md) untuk mutasi atomik, transisi status, dan jurnal operasi objek. Segarkan UI setelah commit berhasil.

Contoh `cookies()`, parameter route, dan API Next.js lainnya harus mengikuti panduan lokal pada `node_modules/next/dist/docs/`. `cookies()` dan parameter route dinamis bersifat async pada versi terpasang. Contoh lama berbasis API sinkron bukan acuan implementasi.

---

## 7. Frontend & Component Patterns

Server Components menjadi pilihan awal. Gunakan Client Components ketika membutuhkan state, event browser, atau pustaka klien. Komponen klien tidak menarik repository, kredensial, atau implementasi server melalui entry point modul.

Form memakai React Hook Form dan Zod, dengan validasi otoritatif tetap di server. Tabel memakai TanStack Table dan state URL sesuai kontrak. Tampilkan keadaan memuat, kosong, dan gagal; pertahankan draft ketika mutasi ditolak. Ikuti [kontrak hasil](docs/coding-standard/05-error-handling.md#52-pemetaan-kontrak-dan-umpan-balik) serta [ketahanan layout](docs/coding-standard/11-formatting.md#112-layout-yang-tahan-variasi-konten).

---

## 8. Database & Storage Patterns

Ikuti [model data aktif](docs/technical-specs/06-data-model.md), [SEC-04](docs/coding-standard/09-security-and-secrets.md#94-sec-04-akses-postgresql), dan [SEC-07](docs/coding-standard/09-security-and-secrets.md#97-sec-07-objek-privat). Role runtime minimum bukan pemilik tabel dan tidak memiliki BYPASSRLS; identitas transaksi berasal dari sesi terverifikasi. Gunakan query berparameter, constraint, serta transaksi sesuai operasi.

Semester dapat aktif bersamaan. Migrasi versioned mengatur profil, lima tabel master, kelas, peserta, penugasan, constraint, dan RLS. Seed dev/QA menyediakan profil Administrator sintetis; fixture lain dibuat oleh tes stack. `scripts/schema.sql` dan `scripts/seed.sql` tetap menjadi referensi pemetaan awal. Stack lokal memakai port, project, volume, bucket, dan identitas terpisah. Repository PostgreSQL CRUD Program Studi, Semester, Dosen, dan Mahasiswa memakai transaksi dengan konteks RLS Administrator; Mata Kuliah belum terhubung. Arsip mengikuti [jurnal, idempotensi, dan pemulihan](docs/technical-specs/12-archive-storage.md).

---

## 9. Document Generation & Import Standards

Dokumen mengikuti [spesifikasi Dokumen Operasional](docs/technical-specs/13-operational-documents.md), [kontrak API](docs/api-specs/06-operational-documents.md), serta templat cetak dan impor yang dirujuk operasi terkait. Gunakan CSS print untuk cetak HTML A4/F4, `@react-pdf/renderer` untuk PDF, dan ExcelJS untuk XLSX. Aturan nilai dan penugasan berasal dari modul pemilik, tidak disalin ke renderer.

Impor divalidasi di server sebelum penyimpanan. NIM dan NIP, header, duplikasi, baris valid/gagal, serta transaksi mengikuti kontrak Data Master aktif. Validasi browser membantu pengguna dan tidak menggantikan validasi server. Terapkan [SEC-06](docs/coding-standard/09-security-and-secrets.md#96-sec-06-impor-dan-unggah) dan [SEC-12](docs/coding-standard/09-security-and-secrets.md#912-sec-12-formula-spreadsheet).

---

## 10. Testing Standards (MANDATORY TDD)

Ikuti [standar pengujian](docs/coding-standard/08-tests.md) dan [strategi pengujian](docs/guides/TESTING_STRATEGY.md). Perubahan perilaku memakai TDD: buktikan gagal karena perilaku belum tersedia, buat lulus, lalu refactor. Buktikan setiap tes baru gagal ketika perilaku dirusak dan pulihkan implementasi sebelum handoff. Dokumentasi saja diverifikasi melalui konsistensi isi, perintah, dan tautan.

Gunakan AAA, fixture deterministik, dan tes pada batas perilaku terkuat. Repository memori boleh untuk unit test; mock hanya pada batas eksternal. Tolak pola tes tanpa daya deteksi pada standar 8.3. Wiring memerlukan tes browser realistis beserta jalur gagal, kosong, atau akses sesuai kartu. Nama tes pembukti AC mencantumkan ID nyata dari dokumen bisnis.

Target coverage logika bisnis minimal 80% belum memiliki pengukuran atau enforcement pada konfigurasi Vitest. Jangan menyatakan target tercapai hanya karena suite lulus. Tes stack membuktikan migrasi, constraint, RLS profil/master, CRUD Program Studi, Semester, dan Dosen, autentikasi QA via Auth API, dan operasi objek dasar; tes itu belum membuktikan CRUD Mata Kuliah/Mahasiswa, login UI, atau alur bisnis Arsip.

---

## 11. SOLID Principles

Terapkan prinsip ini melalui [kepemilikan modul](docs/coding-standard/03-structure-and-layering.md): satu tanggung jawab per unit, dependensi pada port bertipe, kontrak adapter yang dapat saling menggantikan, dan pemisahan antarmuka berdasarkan kebutuhan pemanggil. Jangan menambah abstraksi, wrapper, atau opsi tanpa pemakai saat ini.

Berkas sumber dan tes maksimal 300 baris, mulai dipecah sekitar 250 baris menurut tanggung jawab di dalam modul yang sama. Vendor, hasil generator, lockfile, dan dokumentasi dikecualikan. Kompleksitas fungsi maksimal 10, tanpa menonaktifkan aturan. Rincian ada di [ukuran dan kompleksitas](docs/coding-standard/04-file-and-function-size.md).

---

## 12. Security Best Practices

Setiap kontrol [SEC-01 sampai SEC-12](docs/coding-standard/09-security-and-secrets.md) memiliki satu item pada [checklist keamanan](docs/code-review-checklist/04-security.md). Verifikasi sesi/profil di setiap entry point server internal; Proxy atau layout tidak menggantikan otorisasi operasi. Mutasi cookie memeriksa origin. Validasi input, akses kelas, RLS, unggahan, bucket privat, respons, health, reset uji, rahasia, dan formula spreadsheet mengikuti kontrol tersebut.

Baca konfigurasi aplikasi melalui `readEnvironment()`; `process.env` langsung hanya pada validator, launcher/build, dan konfigurasi runner tes. Rahasia tetap server-only dan tidak masuk Git, browser, respons, atau log. Variabel target mengikuti spesifikasi lingkungan; perluas validator ketika integrasi diimplementasikan.

---

## 13. Error Handling Guidelines

Gunakan [hasil domain terstruktur](docs/coding-standard/05-error-handling.md). Fungsi modul mengembalikan `Result<T>`; HTTP JSON memakai `{ data }` atau `{ error }`, kecuali kontrak khusus health/reset. Petakan kode dan status sesuai operasi, dengan pesan aman berbahasa Indonesia. Tangani error adapter pada pemilik operasi; jangan mengubah kegagalan menjadi hasil kosong atau angka nol.

Jangan membocorkan SQL, kredensial, key objek, atau detail internal. Kode error historis PostgREST tidak menggantikan kontrak API aktif untuk data layer Drizzle.

---

## 14. Performance Guidelines

Ikuti [akses data sesuai kebutuhan](docs/coding-standard/03-structure-and-layering.md#33-akses-data-sesuai-kebutuhan). Pilih kolom yang dipakai, filter/paginasi pada database, dan gunakan urutan stabil. Ekspor serta roster tetap membaca seluruh cakupan yang diwajibkan kontrak. Hindari pengulangan aturan domain antara UI dan ekspor.

Gunakan pembacaan awal melalui Server Components. Batasi pemrosesan impor di server sebelum parsing penuh. Paralelkan hanya pekerjaan independen dan lepaskan resource yang dibuka. Optimasi mengikuti bukti pengukuran dan NFR aktif.

---

## 15. Git Workflow & Quality Gates

### 15.1 Branching Strategy

Ikuti [kebijakan Git/PR](docs/coding-standard/10-comments-commits-and-docs.md#103-branch-commit-dan-penyelesaian-pr). Branch kartu memakai `<type>/<card-id>-<slug>`, misalnya `feat/BE-S1-02-program-management`; issue tanpa kartu memakai `<type>/<issue-number>-<slug>`. Pilih base integrasi sesuai repo/kartu. Contoh lama `feature/issue-*` tidak berlaku untuk pekerjaan baru.

### 15.2 Conventional Commits

Gunakan Conventional Commits, kalimat perintah bahasa Inggris, karakter ASCII, dan identitas kartu/issue pada subjek atau body. Contoh: `feat(master-data): implement program management [BE-S1-02]`. Pesan commit dan teks PR tidak memuat atribusi atau baris generator. Isi PR memakai heading Summary, Card, Tests, dan Checklist, dengan bukti AC serta keterbatasan yang dinyatakan.

### 15.3 Quality Gates (MANDATORY Before Commit)

Untuk perubahan kode, jalankan dari root repo:

```bash
bun run complete-check
bun run test:e2e
```

`complete-check` mencakup typecheck, lint, format, seluruh Vitest, dan build. `check:fast` untuk pemeriksaan antara. Dokumentasi saja memakai pemeriksaan isi, perintah, tautan, dan kebijakan hook. Jangan menggunakan `--no-verify` untuk melewati gate.

[Perkakas dan enforcement](docs/coding-standard/07-dependencies-and-tooling.md) menjelaskan batas hook lokal. Workflow CI dan pengukuran coverage belum tersedia. [Checklist review](docs/code-review-checklist/_index.md) menjadi pemeriksaan manual bersama syarat review pada bagian 16.4.

---

## 16. AI Agent Workflow ("No Code, No Problem")

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│              "NO CODE, NO PROBLEM"                          │
│                                                             │
│   The best code is no code. The best fix is prevention.     │
│   Write only what's necessary. Delete what's not.           │
│   Simplicity is the ultimate sophistication.                │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 16.0 TDD-First Principle (ABSOLUTE REQUIREMENT)

TDD wajib untuk implementasi fitur, perbaikan bug, dan perubahan perilaku. Refactoring mempertahankan tes perilaku yang relevan dan membuktikan tes baru bila ditambahkan. Dokumentasi saja diperiksa melalui isi, perintah, serta tautan sesuai standar pengujian. Tidak perlu menambah tes aplikasi yang hanya mencerminkan teks dokumentasi.

#### Siklus TDD:

1. **RED:** Tulis test yang mendeskripsikan perilaku yang diharapkan. Jalankan test dan pastikan gagal dengan alasan yang tepat.
2. **GREEN:** Tulis kode seminimal mungkin untuk membuat test tersebut lulus.
3. **REFACTOR:** Rapikan struktur kode dengan tetap memastikan seluruh test tetap lulus (hijau).

### 16.0.1 Zero-Impact Implementation (ABSOLUTE REQUIREMENT)

**KODE BARU TIDAK BOLEH MERUSAK FUNGSIONALITAS YANG SUDAH ADA.**

- Jalankan full test suite sebelum melakukan perubahan kode.
- Jika ada test eksisting yang rusak akibat kode baru, **batalkan (revert)** dan perbaiki pendekatan tanpa merusak fungsi yang sudah berjalan.
- Jaga kompatibilitas data dan skema database.

### 16.1 Pre-Implementation Codebase Exploration (MANDATORY)

Sebelum menulis baris kode apa pun, agen **WAJIB** membaca dan memahami konteks proyek dari:

1. `docs/requirements/PRD.md`: Pahami ruang lingkup dan batasan modul.
2. Gunakan `docs/business/sprint-breakdown.md` untuk mencari cerita terkait dan `docs/business/acceptance-criteria.md` untuk membuka skenario Gherkin tugas yang dikerjakan.
3. `docs/technical-specs/06-data-model.md` dan kontrak API aktif: pahami model data target. SQL awal memberi konteks historis.
4. `dist/screens/*.html` — Periksa referensi UI visual yang sudah disiapkan di prototipe.

### 16.2 Task Planning: Breaking Down Milestones (MANDATORY)

- Pecah tugas menjadi unit-unit kecil yang independen dan dapat diselesaikan dalam 1 PR.
- Setiap tugas harus memiliki kriteria penerimaan yang jelas sesuai kode AC (misal `AC-MD-001.01`).
- Prioritas P0 (Security vulnerabilities / Data integrity) harus selalu diselesaikan terlebih dahulu.

### 16.4 Review Requirements (Score-Based Approval)

Setiap PR harus melalui peninjauan mendalam dengan skor rata-rata minimal **9.5 / 10** sebelum disetujui:

| Aspek Peninjauan               | Fokus Evaluasi                                                                                   |
| ------------------------------ | ------------------------------------------------------------------------------------------------ |
| **Kualitas Kode & Arsitektur** | Kepatuhan pada Next.js App Router, SOLID, DRY, dan type safety TypeScript.                       |
| **Kepatuhan TDD & Coverage**   | Bukti tes perilaku dan edge case; target coverage bisnis 80% belum memiliki pengukuran otomatis. |
| **Kesesuaian UI/UX**           | Sesuai desain prototype di `dist/` dan spesifikasi di `docs/design/UI_UX_SPECIFICATION.md`.      |
| **Keamanan & Validasi**        | Validasi Zod lengkap, RLS policy terpenuhi, penanganan file aman.                                |

---

## 17. Claude Code Configuration

### 17.1 File Location Rules

Seluruh konfigurasi Claude Code dan agent tracking harus berada di root repository:

```text
NEXT-FKG/.claude/
├── plans/                  # Implementation plans per milestone/task
├── docs/                   # Internal agent notes & architecture decisions
└── tasks/                  # Task breakdown & progress tracking
```

---

## Summary Checklist

### Sebelum Melakukan Commit:

Untuk kode, gunakan gate berikut. Dokumentasi saja mengikuti pemeriksaan pada bagian 15.3.

- [ ] TDD Red-Green-Refactor dijalankan untuk perubahan perilaku; dokumentasi diperiksa isi dan tautannya.
- [ ] `bun run typecheck` lolos tanpa error.
- [ ] `bun run lint` lolos tanpa error.
- [ ] `bun run test` lolos (suite Vitest).
- [ ] `bun run build` sukses.
- [ ] Tidak ada hardcoded credentials/secrets.
- [ ] Pesan commit mengikuti standar Conventional Commits.

---

**End of Document**
