# Indeks Dokumentasi Spesifikasi: NEXT

Selamat datang di direktori dokumentasi **NEXT** (*Sistem Manajemen Operasional Akademik Pascasarjana & Spesialis Kedokteran Gigi*).

Seluruh spesifikasi teknis, rancangan arsitektur, kebutuhan produk, panduan antarmuka, format dokumen, dan tugas pengembang telah dikelompokkan secara terstruktur berdasarkan domain berikut:

---

## 📁 Struktur Direktori Dokumentasi

```text
docs/
├── README.md                              # Indeks utama dokumentasi (dokumen ini)
├── requirements/                          # Spesifikasi Kebutuhan & Cerita Pengguna
│   ├── PRD.md                             # Product Requirements Document
│   ├── USER_STORIES.md                    # Daftar User Stories lengkap
│   └── ACCEPTANCE_CRITERIA.md             # Kriteria Penerimaan (AC) per User Story
├── architecture/                          # Arsitektur Sistem, Database, & API
│   ├── ARCHITECTURE.md                    # Arsitektur sistem, auth & data flow
│   ├── DATABASE_SCHEMA.md                 # Skema DDL PostgreSQL, RLS, & Trigger
│   └── API_SPECIFICATION.md               # Kontrak Data Access Layer & Server Actions
├── tasks/                                 # Perencanaan & Pemecahan Tugas Pengembang
│   ├── TASKS_BACKEND_FRONTEND.md          # Roadmap backlog tugas BE & FE
│   └── TASKS_AC_BREAKDOWN.md              # Rincian atomik per nomor AC untuk GitHub Issue
├── design/                                # Panduan Desain Sistem & UI/UX
│   └── UI_UX_SPECIFICATION.md             # Design token, warna, tipografi, & komponen
├── templates/                             # Spesifikasi Templat Dokumen & Data Impor
│   ├── PRINT_TEMPLATES_SPECIFICATION.md   # Tata letak cetak A4/F4 (DHK, DHU, Nilai)
│   └── IMPORT_TEMPLATES_SPECIFICATION.md  # Spesifikasi impor massal XLSX/CSV
└── guides/                                # Panduan Pengembang & Strategi Pengujian
    ├── SETUP_GUIDE.md                     # Panduan setup Next.js, Bun, & Supabase
    └── TESTING_STRATEGY.md                # Standar TDD, unit test Vitest, & Playwright
```

---

## 📑 Rincian Berkas per Folder

### 1. [Kebutuhan Produk (`requirements/`)](requirements/)
Modul ini mendefinisikan latar belakang masalah, sasaran produk, batasan cakupan, dan cerita pengguna yang menjadi acuan seluruh pengembangan:
- [**PRD.md**](requirements/PRD.md) — *Product Requirements Document*: visi produk, profil pengguna, modul fungsional, dan *Non-Functional Requirements* (NFR).
- [**USER_STORIES.md**](requirements/USER_STORIES.md) — Daftar skenario pengguna dari perspektif Administrator Akademik FKG.
- [**ACCEPTANCE_CRITERIA.md**](requirements/ACCEPTANCE_CRITERIA.md) — Kriteria pengujian dan penerimaan detail (AC) untuk setiap skenario kebutuhan.

### 2. [Arsitektur & Teknis (`architecture/`)](architecture/)
Dokumen fondasi teknis, model relasional basis data, dan antarmuka integrasi:
- [**ARCHITECTURE.md**](architecture/ARCHITECTURE.md) — Arsitektur Server-Centric/BFF Next.js App Router, Drizzle ORM, Supabase Auth/Storage, dan alur data.
- [**DATABASE_SCHEMA.md**](architecture/DATABASE_SCHEMA.md) — Desain skema basis data PostgreSQL, relasi ERD, aturan RLS, fungsi SQL, dan pemicu (*triggers*).
- [**API_SPECIFICATION.md**](architecture/API_SPECIFICATION.md) — Spesifikasi antarmuka fungsi data layer, mutasi Server Actions, dan tipe kembalian.

### 3. [Tugas & Backlog (`tasks/`)](tasks/)
Daftar rincian kerja untuk pengembang Backend dan Frontend:
- [**TASKS_BACKEND_FRONTEND.md**](tasks/TASKS_BACKEND_FRONTEND.md) — Daftar urutan tugas bertahap (BE-01 s/d BE-25 dan FE-01 s/d FE-25) berserta relasi dependensi.
- [**TASKS_AC_BREAKDOWN.md**](tasks/TASKS_AC_BREAKDOWN.md) — Pemecahan tugas atomik per nomor AC untuk kebutuhan impor issues ke GitHub Project / Kanban.

### 4. [Desain Antarmuka (`design/`)](design/)
Pedoman perancangan antarmuka pengguna:
- [**UI_UX_SPECIFICATION.md**](design/UI_UX_SPECIFICATION.md) — Design system token, palet warna Biru Akademik FKG, hierarki tipografi Inter, komponen interaktif, dan layout responsif.

### 5. [Templat Dokumen & Impor (`templates/`)](templates/)
Standarisasi format masukan dan luaran berkas:
- [**PRINT_TEMPLATES_SPECIFICATION.md**](templates/PRINT_TEMPLATES_SPECIFICATION.md) — Standar dimensi kertas (A4 & F4), margin, kop resmi, dan tata letak cetak dokumen operasional (DHK 16 pertemuan, DHU, dan Rekapitulasi Nilai).
- [**IMPORT_TEMPLATES_SPECIFICATION.md**](templates/IMPORT_TEMPLATES_SPECIFICATION.md) — Spesifikasi kolom berkas Excel (`.xlsx`) dan CSV untuk impor massal Mahasiswa dan Dosen beserta aturan validasi baris.

### 6. [Panduan & Pengujian (`guides/`)](guides/)
Instruksi operasional untuk pengembang:
- [**SETUP_GUIDE.md**](guides/SETUP_GUIDE.md) — Petunjuk instalasi lingkungan lokal, dependensi Bun, konfigurasi variabel lingkungan (`.env.local`), dan migrasi basis data.
- [**TESTING_STRATEGY.md**](guides/TESTING_STRATEGY.md) — Metodologi Test-Driven Development (TDD), target cakupan uji 80%, konfigurasi Vitest, dan pengujian E2E Playwright.

---

> [!NOTE]
> Standar koding, konvensi penamaan, dan aturan kerja agen AI secara lengkap dirangkum pada berkas [`CLAUDE.md`](../CLAUDE.md) di direktori utama repositori.
