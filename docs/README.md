# Indeks Dokumentasi Spesifikasi: NEXT

Selamat datang di direktori dokumentasi **NEXT** (*Sistem Manajemen Operasional Akademik Pascasarjana & Spesialis Kedokteran Gigi*).

Seluruh spesifikasi teknis, rancangan arsitektur, kebutuhan produk, panduan antarmuka, format dokumen, dan tugas pengembang telah dikelompokkan secara terstruktur berdasarkan domain berikut:

---

## 📁 Struktur Direktori Dokumentasi

```text
docs/
├── README.md                              # Indeks utama dokumentasi (dokumen ini)
├── requirements/                          # PRD dan dokumen kebutuhan sebelumnya
├── business/                              # Cerita pengguna dan kriteria penerimaan
│   ├── user-story.md                      # Daftar cerita pengguna
│   ├── sprint-breakdown.md                # Tujuan dan cakupan tiap sprint
│   ├── acceptance-criteria.md             # Indeks skenario
│   └── acceptance-criteria-breakdown/    # Skenario Gherkin per sprint
├── technical-specs/                       # Rancangan teknis implementasi
├── api-specs/                             # Kontrak antarmuka dan status operasi
├── architecture/                          # Dokumen arsitektur terdahulu
│   ├── ARCHITECTURE.md                    # Arsitektur sistem, auth & data flow
│   ├── DATABASE_SCHEMA.md                 # Skema DDL PostgreSQL, RLS, & Trigger
│   └── API_SPECIFICATION.md               # Referensi historis API
├── archive/tasks/                         # Arsip pemecahan tugas BE dan FE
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
[PRD](requirements/PRD.md) menjelaskan visi produk, profil pengguna, modul fungsional, dan persyaratan nonfungsional.

### 2. Arsitektur dan spesifikasi teknis

- [Spesifikasi teknis](technical-specs/_index.md) memuat rancangan modul, model data, keamanan, dan konfigurasi.
- [Spesifikasi API](api-specs/_index.md) memuat kontrak antarmuka modul, Server Actions, handler HTTP, dan status implementasi.

Referensi historis tersedia di [`architecture/`](architecture/).

- [**ARCHITECTURE.md**](architecture/ARCHITECTURE.md) — Arsitektur Server-Centric/BFF Next.js App Router, Drizzle ORM, Supabase Auth/Storage, dan alur data.
- [**DATABASE_SCHEMA.md**](architecture/DATABASE_SCHEMA.md) — Desain skema basis data PostgreSQL, relasi ERD, aturan RLS, fungsi SQL, dan pemicu (*triggers*).
- [**API_SPECIFICATION.md**](architecture/API_SPECIFICATION.md) mendokumentasikan rancangan data layer dan Server Actions terdahulu.

### 3. [Cerita Pengguna dan Kriteria Penerimaan](business/)

- [Cerita pengguna](business/user-story.md) memuat kebutuhan Administrator Akademik FKG.
- [Pembagian sprint](business/sprint-breakdown.md) memuat tujuan dan cakupan masing-masing sprint.
- [Indeks kriteria penerimaan](business/acceptance-criteria.md) menghubungkan setiap sprint dengan skenario Given/When/Then.

Setelah skenario diubah, jalankan `python3 scripts/build_ac_index.py --write` dari root repositori untuk memperbarui indeks.

Rincian teknis dan dependensi dari rencana sebelumnya tersedia di [arsip tugas](archive/tasks/).

### 4. [Desain Antarmuka (`design/`)](design/)
Pedoman perancangan antarmuka pengguna:
- [**UI_UX_SPECIFICATION.md**](design/UI_UX_SPECIFICATION.md) — Design system token, palet warna Biru Akademik FKG, urutan navigasi menu, komponen interaktif, dan layout responsif.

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
