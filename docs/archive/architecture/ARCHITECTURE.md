> **Arsip historis.** Rancangan aktif berada di [spesifikasi teknis](../../technical-specs/_index.md) dan [spesifikasi API](../../api-specs/_index.md). Isi berikut menggambarkan rancangan terdahulu.

# Arsitektur Dokumen: NEXT

Sistem NEXT menggunakan tumpukan teknologi modern untuk memastikan performa yang cepat, keamanan yang tinggi, type-safety menyeluruh, dan kemudahan pemeliharaan (*maintainability*).

## 1. System Architecture Overview

Sistem mengadopsi arsitektur **Server-Centric / Backend-for-Frontend (BFF)** dengan Next.js App Router, di mana operasi data relasional dan transaksi database ditangani oleh **Drizzle ORM** yang terhubung langsung ke **Supabase PostgreSQL**, sementara layanan autentikasi sesi dan penyimpanan berkas arsip dikelola oleh **Supabase Auth & Storage**.

```mermaid
graph TD
    Client[Next.js Client Components\nReact Hook Form, TanStack Table, nuqs]
    Server[Next.js Server Components & Server Actions\nApp Router, Middleware]
    Auth[Supabase Auth\nSession Cookies via @supabase/ssr]
    Storage[Object Storage: MinIO / Supabase\nBucket: arsip-bucket]
    Drizzle[Drizzle ORM\nType-safe Queries, Relational API, db.transaction]
    DB[(Supabase PostgreSQL\nTriggers, Constraints, Pooler 6543)]

    Client <-->|Server Actions / Server Fetch| Server
    Client <-->|Auth Client SDK| Auth
    Server <-->|Session Verification| Auth
    Server <-->|Upload / Download Signed URL| Storage
    Server <-->|ORM Queries & Transactions| Drizzle
    Drizzle <-->|Connection Pooler Supavisor| DB
```

## 2. Tech Stack Detail

- **Framework:** Next.js 14+ (App Router, Server Components & Server Actions)
- **Language:** TypeScript 5+ (Strict mode end-to-end type safety)
- **Styling:** Tailwind CSS, Lucide React
- **UI Components:** shadcn/ui (berbasis Radix UI)
- **Database & Cloud Infrastructure:**
  - **Database Host:** Supabase PostgreSQL 15+ (Managed Cloud PostgreSQL, Database Triggers & Functions)
  - **Auth:** Supabase Auth via `@supabase/ssr` (Cookie-based session untuk Administrator Akademik)
  - **Storage:** MinIO Object Storage (Self-hosted S3-compatible) / Supabase Storage (Private bucket `arsip-bucket` maks 5MB)
- **ORM & Data Layer:**
  - **ORM:** Drizzle ORM (`drizzle-orm`, `postgres` / `postgres-js`)
  - **Migration & Schema CLI:** `drizzle-kit`
  - **Data Access Pattern:** Next.js Server Actions & Server Components (Direct Server-side Data Access)
- **Forms & Validation:** React Hook Form + Zod + `@hookform/resolvers`
- **Data Table & URL State:** TanStack Table v8 + `nuqs` (Type-safe URL search params untuk pagination, sorting, & filtering)
- **PDF & Cetak Dokumen:**
  - **Print Layout Utama:** Native Web Print (`@media print` + CSS `@page` ukuran A4 & F4 Folio 215x330mm) untuk pratinjau dan hasil cetak fisik tajam berbasis vektor.
  - **Direct PDF Download:** `@react-pdf/renderer` (komponen JSX deklaratif untuk generate file PDF siap unduh).
- **Excel Processing:** `exceljs` (Ekspor laporan dan template berformat resmi dengan kop surat, border, lebar kolom otomatis, serta parser aman untuk bulk import mahasiswa & dosen).
- **Testing Suite:** Vitest, `@testing-library/react`, Playwright (E2E)
- **Runtime & Package Manager:** Bun

## 3. Project Structure

Struktur direktori Next.js yang direkomendasikan:

```text
src/
  app/
    (auth)/
      login/
        page.tsx
    (dashboard)/
      layout.tsx
      dashboard/
        page.tsx
      master-data/
        program-studi/
        tahun-ajaran/
        mata-kuliah/
        mahasiswa/
        dosen/
      kelas/
        page.tsx
        [kelasId]/
          page.tsx
          dhk/
            page.tsx       # Print preview & export DHK (PDF/Excel)
          dhun/
            page.tsx       # Print preview & export DHUN (PDF/Excel)
          nilai/
            page.tsx       # Input & Cetak Rekap Nilai Terisi
      arsip/
        page.tsx
        rekap/
        verifikasi/
      pengaturan/
    api/                   # Route handlers (jika diperlukan untuk webhook/stream)
  components/
    ui/                    # Komponen dari shadcn/ui (Button, Dialog, Select, dll)
    forms/                 # Form components terisolasi (RHF + Zod)
    tables/                # Komponen data table TanStack Table
    layouts/               # Header, Sidebar, Breadcrumb
    print/                 # Template cetak & ekspor (DHK, DHUN, Nilai)
  lib/
    db/
      index.ts             # Inisialisasi koneksi Drizzle ORM (postgres-js)
      schema.ts            # Definisi skema tabel, relasi, dan enum TypeScript
    supabase/
      client.ts            # Supabase client untuk browser (Auth)
      server.ts            # Supabase client untuk Server Actions/Components (Auth)
      middleware.ts        # Helper session refresh di Next.js Middleware
    storage.ts             # S3/MinIO Object Storage client helper (Upload, Presigned URL)
    actions/               # Next.js Server Actions (CRUD & business logic)
    utils/
    validators/            # Skema validasi Zod (shared client/server)
  types/                   # Global TypeScript Interfaces/Types
  hooks/                   # Custom React Hooks
drizzle.config.ts          # Konfigurasi Drizzle Kit untuk migrasi database
```

## 4. Authentication Flow
- Pengguna (Administrator Akademik) login melalui rute `/login` menggunakan **Supabase Auth** (Email/Password).
- Setelah sukses, Supabase membuat sesi yang disimpan secara aman dalam *encrypted HTTP-only cookie* via `@supabase/ssr`.
- Sesi dikelola oleh Next.js Middleware (`middleware.ts`) untuk memproteksi seluruh rute internal (`/dashboard/*`, `/master-data/*`, `/kelas/*`, `/arsip/*`). Jika sesi tidak valid atau kedaluwarsa, pengguna otomatis dialihkan kembali ke `/login`.
- Hak akses diverifikasi melalui tabel `profiles` (`role = 'admin'`).

## 5. Data Access & State Management
- **Drizzle ORM dengan Server Components:** Digunakan secara default untuk mengambil (*fetching*) data langsung di sisi server dengan latensi rendah dan *type safety* 100% tanpa query string PostgREST.
- **Server Actions:** Digunakan untuk seluruh mutasi data (Create, Update, Delete, Batch Insert, dan Transaksi).
- **Atomic Database Transactions:** Operasi multi-tabel (misal pembuatan kelas bersamaan dengan penugasan 1 PJMK + dosen pengampu + plotting puluhan mahasiswa) dibungkus dalam `db.transaction(async (tx) => { ... })` untuk menjamin integritas data (ACID).
- **Client Components:** Digunakan hanya untuk elemen interaktif (form input, modal dialog, TanStack Table, upload dropzone).
- **URL Query State (`nuqs`):** State tabel (nomor halaman, keyword pencarian, filter prodi, filter semester) disinkronkan ke URL parameter browser agar link tabel dapat di-bookmark dan di-refresh dengan status yang konsisten.

## 6. File Upload Architecture
- Terintegrasi dengan **Object Storage** (MinIO S3-Compatible / Supabase Storage).
- Setiap file scan fisik yang sudah ditandatangani basah (DHK, DHU, Lembar Nilai) diunggah ke private bucket `arsip-bucket`.
- **Keamanan & Otorisasi:** Hanya *Authenticated Admin* yang berhak mengunggah, memperbarui, dan menghapus berkas. Berkas diakses melalui *Presigned/Signed URL* berdurasi terbatas (3600 detik).
- **Validasi Unggahan:** Validasi sisi klien dan server menggunakan Zod (ukuran file maksimal 5MB, format diperbolehkan: `.pdf`, `.jpg`, `.jpeg`, `.png` sesuai BR-006 & BR-007).

## 7. PDF/Excel Generation Strategy
- **PDF & Dokumen Cetak (DHK, DHU, Form Nilai):**
  - **Metode Utama (Native CSS Print):** Menggunakan halaman print preview khusus dengan utility Tailwind CSS (`@media print`) dan deklarasi `@page` (A4 dan F4/Folio 215x330mm). Metode ini menghasilkan dokumen teks vektor murni yang tajam di kertas printer fisik tanpa masalah font buram/raster.
  - **Metode Unduh Langsung:** Menggunakan library `@react-pdf/renderer` di sisi client/server untuk menghasilkan berkas `.pdf` murni secara instan jika Admin memilih opsi unduh file.
- **Excel Export & Import (Mahasiswa, Dosen, Rekap Nilai):**
  - Menggunakan library **`exceljs`** untuk:
    1. Membuat berkas templat impor dan laporan rekapitulasi lengkap dengan kop surat resmi FKG, penataan sel (*merge*), border ganda, dan pewarnaan header.
    2. Membaca dan memvalidasi berkas unggahan Excel/CSV secara aman tanpa kerentanan lisensi atau keamanan.

## 8. Deployment Architecture
- **Frontend / BFF:** Vercel (mendukung penuh App Router Next.js 14, Server Actions, dan Edge/Node runtime).
- **Database & Storage:** Supabase Cloud:
  - Database diakses oleh Drizzle melalui Supabase Connection Pooler / Supavisor (Port 6543 untuk transaction pooler).
  - Storage & Auth diakses melalui REST SDK `@supabase/ssr`.

## 9. Security Considerations
- **Environment Protection:** Kredensial koneksi PostgreSQL (`DATABASE_URL`) hanya berada di sisi server (*server-only*), tidak pernah terekspos ke bundle browser client (`NEXT_PUBLIC_*`).
- **Database Triggers & Constraints:** Logika bisnis mutlak (seperti hanya 1 semester aktif, maksimal 1 PJMK per kelas, dan konversi angka ke huruf atau validasi input huruf sesuai BR-005) ditegakkan langsung pada level PostgreSQL database melalui triggers dan check constraints.
- **Input Validation:** Zod digunakan untuk validasi skema input berlapis, baik pada formulir frontend maupun Server Actions.
- **File Upload Security:** Supabase Storage policies membatasi tipe MIME dan kuota ukuran berkas (maks. 5MB).
- **CSRF & XSS:** Next.js mengamankan Server Actions secara default dengan proteksi CSRF berbasis header origin, cookie `SameSite=Lax/Strict`, serta sanitasi konten.
