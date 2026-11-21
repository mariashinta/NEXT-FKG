# NEXT Coding Standards & Project Guidelines

**Sistem Manajemen Operasional Akademik Pascasarjana & Spesialis Kedokteran Gigi (NEXT)**

**Version:** 1.0.0  
**Last Updated:** 2026-09-28  
**Architecture:** Next.js 14+ (App Router) + Supabase (PostgreSQL, Auth, Storage)

---

## Project Overview

Aplikasi **NEXT** adalah sistem operasional akademik terpusat untuk Fakultas Kedokteran Gigi (FKG) pada 3 jenjang pendidikan lanjutan: **PPDGS** (Program Pendidikan Dokter Gigi Spesialis), **Magister (S2)**, dan **Doktoral (S3)**.

- **Primary User:** **Administrator Akademik FKG** (Akses tunggal/Superuser). Dosen dan Mahasiswa adalah entitas data yang dikelola di dalam sistem, bukan pengguna yang melakukan login mandiri.
- **Fokus Utama:** Digitalisasi data master, plotting kelas dan penugasan dosen multi-role, pencetakan dokumen siap cetak (DHK, DHU, Lembar Nilai) standar A4/F4, input nilai angka atau huruf dengan konversi otomatis untuk input angka, serta repositori dan tracking verifikasi arsip berkas bertanda tangan basah.

---

## Project Configuration

| Setting | Value | Description |
|---------|-------|-------------|
| **Language** | `TypeScript 5+` | Strict mode end-to-end type safety |
| **Runtime & Package Manager** | `bun` | Runtime cepat dan package manager utama |
| **Fullstack Framework** | `Next.js 14+` | App Router, Server Components & Server Actions |
| **UI Library & Components** | `React 18+`, `shadcn/ui`, `Radix UI` | Accessible modern component primitives |
| **Styling** | `Tailwind CSS`, `Lucide React` | Utility-first styling & consistent icons |
| **BaaS & Cloud Database** | `Supabase (PostgreSQL 15+)` | PostgreSQL host & Auth session |
| **Object Storage** | `MinIO (S3-Compatible)` / `Supabase Storage` | Penyimpanan berkas arsip scan (DHK & DHUN) |
| **ORM & Data Layer** | `Drizzle ORM` (`drizzle-orm`, `postgres`, `drizzle-kit`) | Type-safe queries, relational API, ACID transactions |
| **Storage & BaaS Client Libraries** | `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `@supabase/ssr` | S3 client & cookie-based Supabase Auth session |
| **Forms & Validation** | `React Hook Form`, `Zod`, `@hookform/resolvers` | Strict client & server-side schema validation |
| **Data Tables & URL State** | `TanStack Table v8`, `nuqs` | Headless data table & URL search params synchronization |
| **PDF & Print Processing** | Native CSS Print (`@media print`), `@react-pdf/renderer` | Layout cetak A4/F4 vektor & programmatic PDF download |
| **Excel Processing** | `exceljs` | Bulk import & styled export (kop surat, border, auto-width) |
| **Testing Suite** | `Vitest`, `@testing-library/react`, `Playwright` | Unit, integration & end-to-end testing |
| **Linting & Formatting** | `ESLint (Next.js config)`, `Prettier` | Code consistency and quality gates |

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

Seluruh implementasi fitur **WAJIB** merujuk pada spesifikasi dokumen di direktori `docs/`:

| Dokumen | Lokasi | Kegunaan Utama |
|---------|--------|----------------|
| **Indeks Dokumentasi** | [docs/README.md](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/docs/README.md) | Indeks utama navigasi seluruh berkas dokumentasi |
| **PRD** | [docs/requirements/PRD.md](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/docs/requirements/PRD.md) | Visi produk, persona, batasan modul, dan non-functional requirements |
| **Cerita Pengguna** | [docs/requirements/USER_STORIES.md](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/docs/requirements/USER_STORIES.md) | Daftar User Stories lengkap dari sudut pandang Administrator Akademik |
| **Kriteria Penerimaan** | [docs/requirements/ACCEPTANCE_CRITERIA.md](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/docs/requirements/ACCEPTANCE_CRITERIA.md) | Kriteria pengujian (AC) detail tiap user story |
| **Arsitektur Sistem** | [docs/architecture/ARCHITECTURE.md](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/docs/architecture/ARCHITECTURE.md) | Diagram arsitektur, auth flow, upload flow, state management, direktori Next.js |
| **Skema Database** | [docs/architecture/DATABASE_SCHEMA.md](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/docs/architecture/DATABASE_SCHEMA.md) | Skema relasi PostgreSQL, RLS policies, trigger rules, dan function database |
| **Spesifikasi API** | [docs/architecture/API_SPECIFICATION.md](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/docs/architecture/API_SPECIFICATION.md) | Kontrak fungsi data layer Supabase PostgREST & Next.js Server Actions |
| **Daftar Tugas BE & FE** | [docs/tasks/TASKS_BACKEND_FRONTEND.md](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/docs/tasks/TASKS_BACKEND_FRONTEND.md) | Roadmap daftar tugas berurutan dengan relasi dependensi |
| **Rincian Tugas AC** | [docs/tasks/TASKS_AC_BREAKDOWN.md](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/docs/tasks/TASKS_AC_BREAKDOWN.md) | Rincian unit tugas per nomor AC untuk GitHub Issue & Project |
| **UI/UX Spesifikasi** | [docs/design/UI_UX_SPECIFICATION.md](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/docs/design/UI_UX_SPECIFICATION.md) | Palet warna, tipografi, desain halaman, dan layout responsif |
| **Spesifikasi Dokumen Cetak** | [docs/templates/PRINT_TEMPLATES_SPECIFICATION.md](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/docs/templates/PRINT_TEMPLATES_SPECIFICATION.md) | Layout cetak A4/F4 untuk DHK (16 sesi), DHU, dan Form Nilai |
| **Spesifikasi Template Impor** | [docs/templates/IMPORT_TEMPLATES_SPECIFICATION.md](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/docs/templates/IMPORT_TEMPLATES_SPECIFICATION.md) | Kolom wajib, validasi baris, dan penanganan bulk error XLSX/CSV |
| **Panduan Setup** | [docs/guides/SETUP_GUIDE.md](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/docs/guides/SETUP_GUIDE.md) | Instruksi setup awal, Bun CLI, env variables, migrasi & seed |
| **Strategi Pengujian** | [docs/guides/TESTING_STRATEGY.md](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/docs/guides/TESTING_STRATEGY.md) | Strategi Unit Test (Vitest), Integration, dan E2E (Playwright) |
| **SQL Migrasi & Seed** | [scripts/schema.sql](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/scripts/schema.sql), [scripts/seed.sql](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/scripts/seed.sql) | DDL tables, enum, trigger & data awal |

---

## 2. Core Business Rules & Domain Logic

Setiap kode yang dibuat harus patuh pada aturan bisnis (Business Rules) berikut:

| ID | Nama Aturan | Deskripsi & Validasi |
|----|-------------|----------------------|
| **BR-001** | **Multi-Semester Aktif** | Sistem mendukung **lebih dari 1** semester berstatus aktif (`is_active = true`) dalam satu waktu di tabel `tahun_ajaran` untuk memfasilitasi semester reguler dan semester antara/transisi. |
| **BR-002** | **Batas 1 PJMK & Pengampu = Penguji** | Dalam satu kelas, peran `pjmk` maksimal hanya boleh dipegang oleh **1** orang dosen. Tim `pengampu` boleh lebih dari 1 orang dan **otomatis bertindak sebagai penguji** ujian akhir (tidak ada entitas penguji terpisah). |
| **BR-003** | **DHK 16 Pertemuan** | Daftar Hadir Kuliah (DHK) mencakup 16 kali pertemuan. Setiap entitas presensi memiliki ruang tanda tangan mahasiswa dan dosen pengampu. |
| **BR-004** | **Rentang Nilai Angka** | Komponen evaluasi nilai akhir harus berada pada rentang angka bulat/desimal valid `0.00` hingga `100.00`. |
| **BR-005** | **Standar Konversi Nilai Huruf** | Nilai dapat diinput sebagai angka atau huruf. Input angka dikonversi ke huruf dan bobot indeks prestasi:<br>• **85.00 – 100.00** : `A` (Bobot 4.00)<br>• **75.00 – 84.99** : `B+` (Bobot 3.50)<br>• **65.00 – 74.99** : `B` (Bobot 3.00)<br>• **55.00 – 64.99** : `C+` (Bobot 2.50)<br>• **45.00 – 54.99** : `C` (Bobot 2.00)<br>• **35.00 – 44.99** : `D` (Bobot 1.00)<br>• **0.00 – 34.99** : `E` (Bobot 0.00)<br>Input huruf langsung menerima A/B+/B/C+/C/D/E dan tidak membuat nilai angka. |
| **BR-006** | **Riwayat Arsip Berkas DHK & DHUN** | Arsip terdiri dari **DHK** dan **DHUN**. Setiap unggahan disimpan sebagai record baru sehingga satu kelas dapat memiliki beberapa berkas untuk tiap jenis. Tab arsip kelas hanya menampilkan record kelas itu; menu Arsip berada di grup Workspace dan menampilkan ringkasan kelengkapan, tabel status dengan tautan riwayat kelas, serta ekspor rekap. Data Master dan Pengaturan menyusul setelah Workspace. Unggah dan pengelolaan record dilakukan pada detail kelas. Ringkasan memakai status `menunggu` jika belum ada record dan `sudah_unggah` jika masih ada record. Unggah versi baru mempertahankan riwayat sebelumnya; hapus hanya menghapus record terpilih. |
| **BR-007** | **Validasi Berkas Unggahan** | File unggahan arsip scan basah dibatasi maksimal **5 MB** dan format yang diizinkan adalah **PDF, JPG, JPEG, PNG**. |
| **BR-008** | **Pilihan Ekspor PDF & Excel** | Seluruh dokumen cetak (DHK, DHUN, Formulir Nilai) diformat sesuai standar resmi admin FKG dan dapat diekspor dalam format **PDF** siap cetak atau **Excel (.xlsx)**. |

---

## 3. Project Structure

Aplikasi NEXT menggunakan struktur direktori Next.js 14+ App Router:

```text
NEXT-FKG/
├── docs/                       # Dokumentasi spesifikasi lengkap (PRD, Arsitektur, dll)
├── scripts/                    # Skrip database (schema.sql, seed.sql)
├── dist/                       # Referensi prototype HTML/CSS interaktif
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── (auth)/             # Route group autentikasi
│   │   │   └── login/page.tsx
│   │   ├── (dashboard)/        # Route group area terproteksi
│   │   │   ├── layout.tsx      # Sidebar, Header, Session Guard
│   │   │   ├── dashboard/page.tsx
│   │   │   ├── master-data/    # Kelola Prodi, Semester, Matkul, Mahasiswa, Dosen
│   │   │   │   ├── program-studi/page.tsx
│   │   │   │   ├── tahun-ajaran/page.tsx
│   │   │   │   ├── mata-kuliah/page.tsx
│   │   │   │   ├── mahasiswa/page.tsx
│   │   │   │   └── dosen/page.tsx
│   │   │   ├── kelas/          # Daftar kelas dan seluruh alur pada rincian kelas
│   │   │   │   ├── page.tsx
│   │   │   │   └── [kelasId]/
│   │   │   │       ├── page.tsx          # Info kelas
│   │   │   │       ├── mahasiswa/page.tsx
│   │   │   │       ├── dosen/page.tsx
│   │   │   │       ├── dhk/page.tsx
│   │   │   │       ├── dhu/page.tsx
│   │   │   │       ├── nilai/page.tsx
│   │   │   │       └── arsip/page.tsx
│   │   │   ├── operasional/
│   │   │   │   └── formulir-nilai/page.tsx
│   │   │   └── arsip/
│   │   │       └── verifikasi/page.tsx  # Antrean pemeriksaan arsip
│   │   └── api/                # Next.js Route Handlers (jika diperlukan)
│   ├── components/
│   │   ├── ui/                 # Primitif shadcn/ui (button, dialog, table, toast, dll)
│   │   ├── forms/              # Komponen form terisolasi (React Hook Form)
│   │   ├── tables/             # Komponen tabel interaktif (TanStack Table)
│   │   └── layouts/            # Header, Sidebar, PageContainer, Breadcrumbs
│   ├── lib/
│   │   ├── db/                 # Drizzle ORM setup
│   │   │   ├── index.ts        # Database connection pooler (postgres-js)
│   │   │   └── schema.ts       # Definisi skema tabel, relasi, dan enum Drizzle
│   │   ├── actions/            # Next.js Server Actions (CRUD & transactions)
│   │   ├── supabase/           # Client SDK helpers (Auth & Storage)
│   │   │   ├── client.ts       # Browser Client (createBrowserClient)
│   │   │   ├── server.ts       # Server Client (createServerClient dengan cookies)
│   │   │   └── middleware.ts   # Session refresh & route protection
│   │   ├── utils/              # Fungsi utilitas (formatting, grade calculation, cn)
│   │   ├── validators/         # Skema validasi Zod
│   │   └── export/             # Generator Cetak (@media print / @react-pdf) & Excel (exceljs)
│   ├── types/                  # Global TypeScript Interfaces
│   ├── hooks/                  # Custom React Hooks
│   └── middleware.ts           # Root Next.js middleware
├── drizzle.config.ts           # Konfigurasi Drizzle Kit untuk PostgreSQL
├── tests/                      # Suite pengujian Vitest & Playwright
│   ├── unit/                   # Unit test utils, validators, hooks
│   ├── integration/            # Test form flow & data queries
│   └── e2e/                    # Playwright E2E browser tests
├── .env.local                  # Environment variables lokal
├── package.json
└── tsconfig.json
```

---

## 4. Naming Conventions

### 4.1 Files and Directories

| Tipe | Konvensi | Contoh |
|------|----------|--------|
| General utilities & modules | `kebab-case.ts` | `calculate-grade.ts`, `supabase-client.ts` |
| React Components | `PascalCase.tsx` | `GradeFormModal.tsx`, `StudentTable.tsx` |
| App Router Pages & Layouts | `page.tsx`, `layout.tsx` | `src/app/(dashboard)/kelas/page.tsx` |
| Zod Schemas | `kebab-case.schema.ts` | `student.schema.ts`, `class-assignment.schema.ts` |
| Tests | `*.test.ts`, `*.test.tsx` | `grades.test.ts`, `login.test.tsx` |
| Directories | `kebab-case` | `master-data/`, `program-studi/`, `components/` |

### 4.2 Variables, Functions & Types (TypeScript)

| Elemen | Konvensi | Contoh |
|--------|----------|--------|
| Variables & properties | `camelCase` | `studentId`, `academicYear` |
| Constants | `SCREAMING_SNAKE` | `MAX_FILE_SIZE_BYTES`, `ACTIVE_SEMESTER_LIMIT` |
| Functions & methods | `camelCase` | `calculateGradeLetter()`, `fetchClassesBySemester()` |
| React Components & Hooks | `PascalCase` / `useCamelCase` | `StudentTable`, `useClassParticipants` |
| Types & Interfaces | `PascalCase` | `ProgramStudi`, `GradeInput`, `ArchiveStatus` |
| Zod Schemas | `camelCaseSchema` | `createClassSchema`, `importStudentSchema` |

### 4.3 Database Naming (Supabase PostgreSQL)

Sesuai dengan `docs/architecture/DATABASE_SCHEMA.md`:

| Elemen | Konvensi | Contoh |
|--------|----------|--------|
| Tables | `snake_case` (lowercase) | `profiles`, `program_studi`, `tahun_ajaran`, `mata_kuliah`, `mahasiswa`, `dosen`, `kelas`, `kelas_peserta`, `kelas_dosen`, `nilai`, `arsip_dokumen` |
| Columns | `snake_case` | `id`, `created_at`, `program_studi_id`, `is_active`, `nilai_angka`, `nilai_huruf`, `metode_input` |
| Primary keys | `id` (UUID) | `id` |
| Foreign keys | `{referenced_table_singular}_id` | `program_studi_id`, `mata_kuliah_id`, `kelas_id` |
| Enums | `snake_case` | `user_role`, `jenjang_prodi`, `status_dokumen`, `peran_dosen_kelas` |
| Storage Bucket | `snake_case` | `arsip_bucket` |

---

## 5. TypeScript Standards & Type Safety

### 5.1 Strictness Requirements

Konfigurasi `tsconfig.json` **WAJIB** menerapkan `strict: true`:

```json
{
  "compilerOptions": {
    "target": "ESNext",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": {
      "@/*": ["./src/*"]
    }
  }
}
```

### 5.2 Type Safety Rules (STRICT)

| Tipe | Aturan | Keterangan |
|------|--------|------------|
| `any` | **DILARANG KERAS (BANNED)** | Dilarang menggunakan `any` di seluruh codebase, termasuk file unit test. |
| `unknown` | Diizinkan terbatas | Wajib dipadukan dengan Type Guard atau skema validasi Zod sebelum digunakan. |
| Explicit Types | **DIHARUSKAN (PREFERRED)** | Gunakan interface/type eksplisit dari database types atau Zod inference. |

```typescript
// ❌ DILARANG:
function processStudent(data: any) { ... }
const result = (response as any).data;

// ✅ BENAR:
import { z } from "zod";
import { studentSchema, type StudentInput } from "@/lib/validators/student.schema";

export function processStudent(data: StudentInput): Student {
  const validated = studentSchema.parse(data);
  return validated;
}
```

---

## 6. Backend & Data Access Patterns

Aplikasi NEXT berkomunikasi dengan Supabase melalui Server Components, Server Actions / Route Handlers, atau Client SDK terotorisasi.

### 6.1 Supabase Clients Setup

Gunakan `@supabase/ssr` untuk mengelola sesi cookie secara aman:

**Browser Client (`src/lib/supabase/client.ts`):**
```typescript
import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database.types";

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
```

**Server Client (`src/lib/supabase/server.ts`):**
```typescript
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/database.types";

export function createClient() {
  const cookieStore = cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          try {
            cookieStore.set({ name, value, ...options });
          } catch {
            // Handled when called from Server Components
          }
        },
        remove(name: string, options: CookieOptions) {
          try {
            cookieStore.set({ name, value: "", ...options });
          } catch {
            // Handled when called from Server Components
          }
        },
      },
    }
  );
}
```

### 6.2 Data Query & Mutation Pattern (Drizzle ORM & Server Actions)

Setiap query ke database menggunakan **Drizzle ORM** yang 100% *type-safe*, baik untuk fetching langsung di Server Components maupun mutasi transaksional di Server Actions:

```typescript
// src/lib/actions/program-studi.ts
"use server";

import { db } from "@/lib/db";
import { programStudi } from "@/lib/db/schema";
import { asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function getProgramStudiAll() {
  return await db.query.programStudi.findMany({
    orderBy: [asc(programStudi.nama)],
  });
}

// Contoh Transaksi ACID (Pembuatan kelas + plotting dosen & mahasiswa)
export async function createKelasWithAssignments(payload: CreateKelasPayload) {
  return await db.transaction(async (tx) => {
    const [newKelas] = await tx
      .insert(kelas)
      .values(payload.kelasData)
      .returning();

    if (payload.dosenAssignments.length > 0) {
      await tx.insert(kelasDosen).values(
        payload.dosenAssignments.map((d) => ({
          kelasId: newKelas.id,
          dosenId: d.dosenId,
          peran: d.peran,
        }))
      );
    }

    if (payload.mahasiswaIds.length > 0) {
      await tx.insert(kelasMahasiswa).values(
        payload.mahasiswaIds.map((mId) => ({
          kelasId: newKelas.id,
          mahasiswaId: mId,
        }))
      );
    }

    revalidatePath("/kelas");
    return newKelas;
  });
}
```

---

## 7. Frontend & Component Patterns

### 7.1 Server vs Client Components

- **Server Components (Default):** Gunakan untuk fetching data awal, rendering layout statis, dan komponen yang tidak memerlukan event listener browser.
- **Client Components (`'use client'`):** Gunakan hanya jika membutuhkan browser hooks (`useState`, `useEffect`, `useForm`), interaksi user (klik modal, unggah file, drag-and-drop), atau library sisi klien (TanStack Table, Canvas).

### 7.2 Form Handling (React Hook Form + Zod)

Seluruh form input harus divalidasi menggunakan Zod schema resolver:

```typescript
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const programStudiSchema = z.object({
  kode: z.string().min(2, "Kode minimal 2 karakter").max(50),
  nama: z.string().min(3, "Nama minimal 3 karakter"),
  jenjang: z.enum(["PPDGS", "S2", "S3"], { required_error: "Pilih jenjang" }),
  kapasitas_default: z.coerce.number().int().min(1, "Minimal kapasitas 1"),
});

type ProgramStudiFormValues = z.infer<typeof programStudiSchema>;

export function ProgramStudiForm({ onSuccess }: { onSuccess: () => void }) {
  const form = useForm<ProgramStudiFormValues>({
    resolver: zodResolver(programStudiSchema),
    defaultValues: {
      kode: "",
      nama: "",
      jenjang: "PPDGS",
      kapasitas_default: 30,
    },
  });

  const onSubmit = async (values: ProgramStudiFormValues) => {
    // Call server action / API route
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      {/* Form fields */}
    </form>
  );
}
```

### 7.3 Data Table Pattern (TanStack Table v8)

Tabel master data, kelas, dan arsip menggunakan TanStack Table terintegrasi dengan gaya shadcn/ui:
- Dukung pagination, search filter, dan multi-select (untuk plotting mahasiswa ke kelas).
- Tangani state kosong (*empty state*), loading skeleton, dan error fallback.

---

## 8. Database & Storage Patterns

### 8.1 Supabase PostgreSQL RLS Policies

Sesuai `docs/architecture/DATABASE_SCHEMA.md`, seluruh tabel di database mengaktifkan RLS (*Row Level Security*). Administrator Akademik memiliki hak akses penuh:

```sql
-- Pastikan RLS aktif
ALTER TABLE program_studi ENABLE ROW LEVEL SECURITY;

-- Policy Administrator
CREATE POLICY "Admin full access" ON program_studi
  FOR ALL
  TO authenticated
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'admin');
```

### 8.2 Database Triggers

Pahami trigger otomatis yang ada di `scripts/schema.sql`:
1. **Trigger Semester Aktif Tunggal (BR-001):** Jika ada baris `tahun_ajaran` di-update menjadi `is_active = true`, semua baris lain di-update menjadi `false`.
2. **Trigger 1 PJMK (BR-002):** Validasi sebelum insert/update ke `kelas_dosen` memastikan tidak ada lebih dari 1 dosen dengan `peran = 'pjmk'` pada satu `kelas_id`.
3. **Trigger Sinkronisasi Nilai (BR-005):** Menghitung `nilai_huruf` otomatis untuk baris bermetode angka; baris bermetode huruf menyimpan pilihan huruf dan membiarkan `nilai_angka` kosong.

### 8.3 Object Storage (MinIO / S3-Compatible & Supabase Storage)

- **Provider Utama:** MinIO Object Storage (Self-hosted via `docker-compose.yml`, 100% S3-Compatible) / Supabase Storage.
- **Bucket nama:** `arsip-bucket` (Private).
- **Struktur direktori penyimpanan di bucket:** `arsip/{tahun_ajaran}/{kelas_id}/{jenis_dokumen}_{timestamp}.{ext}`.
- **Client SDK:** `@aws-sdk/client-s3` dan `@aws-sdk/s3-request-presigner` via helper `src/lib/storage.ts`.
- **Validasi tipe file:** Sisi klien dan server membatasi MIME type `application/pdf`, `image/jpeg`, `image/png` dengan batas ukuran maksimal **5MB** (BR-007).
- **Akses & Pratinjau:** Server Actions / Route Handler membuat Presigned URL berdurasi 3600 detik (1 jam) untuk pratinjau dan unduh berkas privat secara aman tanpa mengekspos bucket ke publik.

---

## 9. Document Generation & Import Standards

### 9.1 Ekspor Dokumen Cetak (DHK, DHU, Lembar Nilai)

Mengacu pada [docs/templates/PRINT_TEMPLATES_SPECIFICATION.md](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/docs/templates/PRINT_TEMPLATES_SPECIFICATION.md):
- **Cetak Fisik & Print Preview (Utama):** Menggunakan halaman print layout berbasis web dengan utility Tailwind CSS (`@media print`) dan deklarasi `@page` CSS untuk dimensi presisi **A4** maupun **F4 (Folio 215x330mm)**. Teks dicetak sebagai vektor murni yang tajam pada printer fisik tanpa artefak canvas.
- **Unduh Langsung (Direct PDF Download):** Menggunakan pustaka deklaratif `@react-pdf/renderer` untuk menghasilkan berkas `.pdf` murni secara instan saat Admin menekan tombol unduh.
- Memuat Kop Surat Resmi FKG, Identitas Kelas (Semester, Prodi, Mata Kuliah, Dosen PJMK), dan tabel presensi/nilai.
- DHK: Tabel 16 pertemuan lengkap dengan kolom tanda tangan mahasiswa dan pengampu.
- Form Nilai: Memuat daftar mahasiswa, nilai angka per komponen, nilai akhir, konversi huruf (BR-005), dan ruang tanda tangan dosen penilai.

### 9.2 Impor & Ekspor Massal Data (Mahasiswa, Dosen, Rekap Arsip)

Mengacu pada [docs/templates/IMPORT_TEMPLATES_SPECIFICATION.md](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/docs/templates/IMPORT_TEMPLATES_SPECIFICATION.md):
- Menggunakan pustaka **`exceljs`** untuk pembuatan berkas template berformat resmi (dengan sel terkunci, header berwarna, border, dan instruksi pengisian) serta ekspor laporan rekapitulasi.
- Menyediakan file template XLSX/CSV yang dapat diunduh oleh Admin.
- Validasi per baris menggunakan Zod sebelum insert ke database via Drizzle.
- Menolak baris dengan duplikasi NIM / NIDN (baik duplikat di file maupun yang sudah ada di database).
- Menyediakan laporan ringkasan: jumlah berhasil, jumlah gagal, dan daftar nomor baris yang gagal beserta alasannya.

---

## 10. Testing Standards (MANDATORY TDD)

### 10.1 Test-Driven Development (TDD) Cycle

Setiap fitur atau perbaikan bug **WAJIB** menerapkan siklus TDD:

```
┌─────────────────────────────────────────────┐
│                 TDD CYCLE                   │
│    ┌─────────┐                              │
│    │   RED   │  Tulis test gagal dahulu     │
│    └────┬────┘                              │
│         ▼                                   │
│    ┌─────────┐                              │
│    │  GREEN  │  Tulis kode minimum lolos    │
│    └────┬────┘                              │
│         ▼                                   │
│    ┌─────────┐                              │
│    │REFACTOR │  Tingkatkan kualitas kode    │
│    └────┬────┘                              │
│         └──────────► Ulangi                 │
└─────────────────────────────────────────────┘
```

### 10.2 Coverage Targets

Sesuai [docs/guides/TESTING_STRATEGY.md](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/docs/guides/TESTING_STRATEGY.md):
- **Minimal 80% coverage** untuk business logic (fungsi utils, validasi Zod, custom hooks, dan Supabase services).
- Pengujian fokus pada behavior bisnis (BR-001 s/d BR-008) dan edge cases.

### 10.3 Contoh Unit Test (Vitest)

Contoh pengujian logika konversi nilai (BR-005):

```typescript
// tests/unit/grades.test.ts
import { describe, it, expect } from "vitest";
import { calculateGradeLetter } from "@/lib/utils/grades";

describe("calculateGradeLetter (BR-005)", () => {
  it("harus mengembalikan A jika nilai >= 85", () => {
    expect(calculateGradeLetter(85)).toBe("A");
    expect(calculateGradeLetter(92.5)).toBe("A");
    expect(calculateGradeLetter(100)).toBe("A");
  });

  it("harus mengembalikan B+ jika 75 <= nilai < 85", () => {
    expect(calculateGradeLetter(75)).toBe("B+");
    expect(calculateGradeLetter(84.99)).toBe("B+");
  });

  it("harus mengembalikan B jika 65 <= nilai < 75", () => {
    expect(calculateGradeLetter(65)).toBe("B");
    expect(calculateGradeLetter(74.99)).toBe("B");
  });

  it("harus mengembalikan C+ jika 55 <= nilai < 65", () => {
    expect(calculateGradeLetter(55)).toBe("C+");
    expect(calculateGradeLetter(64.99)).toBe("C+");
  });

  it("harus mengembalikan C jika 45 <= nilai < 55", () => {
    expect(calculateGradeLetter(45)).toBe("C");
    expect(calculateGradeLetter(54.99)).toBe("C");
  });

  it("harus mengembalikan D jika 35 <= nilai < 45", () => {
    expect(calculateGradeLetter(35)).toBe("D");
    expect(calculateGradeLetter(44.99)).toBe("D");
  });

  it("harus mengembalikan E jika nilai < 35", () => {
    expect(calculateGradeLetter(34.99)).toBe("E");
    expect(calculateGradeLetter(0)).toBe("E");
  });

  it("harus menangani nilai batas / invalid secara aman", () => {
    expect(calculateGradeLetter(-10)).toBe("E");
    expect(calculateGradeLetter(110)).toBe("A");
  });
});
```

---

## 11. SOLID Principles

- **SRP (Single Responsibility):** Setiap komponen/modul hanya memiliki satu tanggung jawab (misal: pisahkan pembuat PDF dari komponen UI form).
- **OCP (Open/Closed):** Desain kode terbuka untuk ekstensi (misal jenis arsip baru) tanpa merusak kode inti yang ada.
- **LSP (Liskov Substitution):** Interface dan tipe turunan harus selalu kompatibel dengan tipe dasarnya.
- **ISP (Interface Segregation):** Pisahkan skema Zod dan tipe TypeScript sesuai konteks penggunaan (hindari satu tipe raksasa yang dipakai untuk semua form).
- **DIP (Dependency Inversion):** Bergantung pada abstraksi klien Supabase melalui helper layer, bukan inisialisasi ad-hoc di dalam komponen.

---

## 12. Security Best Practices

1. **Autentikasi & Otorisasi:** Proteksi rute internal melalui Next.js Middleware (`middleware.ts`). Pastikan pengguna terautentikasi dan memiliki peran `admin`.
2. **Row Level Security (RLS):** Jangan pernah menonaktifkan RLS di pangkalan data Supabase.
3. **Validasi Input Ketat:** Seluruh input form dan mutasi data server wajib melewati validasi Zod.
4. **Keamanan File Upload:** Validasi MIME type, ekstensi berkas, dan batasan ukuran 5MB di sisi klien dan server. Gunakan private bucket Supabase Storage dengan access token/signed URL.
5. **Environment Variables:**
   - Klien: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   - Rahasia server: `SUPABASE_SERVICE_ROLE_KEY` (TIDAK BOLEH berawalan `NEXT_PUBLIC_` dan dilarang terekspos ke klien).

---

## 13. Error Handling Guidelines

1. **PostgREST Errors:** Tangani error code Supabase secara spesifik:
   - `PGRST116`: Data tidak ditemukan (*not found*).
   - `23505`: Unique constraint violation (misal kode matkul/NIM duplikat).
   - `23503`: Foreign key violation (misal menghapus prodi yang masih memiliki mahasiswa/kelas).
2. **UI Feedback:** Tampilkan pesan error yang ramah dan jelas dalam Bahasa Indonesia menggunakan toast notification (`sonner` / shadcn `useToast`).
3. **Empty States & Loading:** Sediakan komponen UI representatif untuk keadaan memuat (*loading skeleton*) dan keadaan data kosong (*empty state*).

---

## 14. Performance Guidelines

1. **Server-Side Fetching:** Gunakan Server Components untuk data fetching awal untuk menghindari *client waterfall*.
2. **Query Filtering & Pagination:** Ambil hanya kolom yang dibutuhkan (`.select('id, nama, kode')`), hindari `select('*')` pada tabel relasi besar. Gunakan paging untuk daftar mahasiswa/kelas.
3. **Client Optimization:** Gunakan `useMemo` dan `useCallback` untuk kalkulasi berat pada tabel atau rekap nilai.
4. **Client-side Excel Parsing:** Proses parsing file template impor di sisi browser sebelum dikirim ke database untuk menghemat sumber daya server.

---

## 15. Git Workflow & Quality Gates

### 15.1 Branching Strategy

```bash
git checkout develop && git pull
git checkout -b feature/issue-{number}-{description}
# Lakukan implementasi...
git commit -m "feat(scope): description"
git push origin feature/issue-{number}-{description}
gh pr create --base develop
```

- `main`: Branch produksi stabil.
- `develop`: Branch integrasi pengembangan.
- `feature/*`: Branch fitur spesifik (dibuat dari `develop`).
- `fix/*` / `hotfix/*`: Branch perbaikan bug.

### 15.2 Conventional Commits

Format commit: `<type>(<scope>): <subject>`
Contoh:
- `feat(kelas): implementasi plotting mahasiswa multi-select`
- `fix(grades): perbaiki batas atas ambang nilai B+ pada BR-005`
- `test(auth): tambah unit test middleware proteksi rute`
- `docs(claude): sesuaikan coding standard dengan dokumen NEXT-FKG`

### 15.3 Quality Gates (MANDATORY Before Commit)

Semua pemeriksaan kualitas berikut **WAJIB LOLOS** sebelum melakukan commit atau merge PR:

```bash
bun run typecheck   # TypeScript check (tsc --noEmit)
bun run lint        # Linting (ESLint)
bun test            # Unit & Integration Tests (Vitest)
bun run build       # Next.js production build verification
```

Dilarang keras menggunakan `--no-verify` untuk melewati pre-commit hook!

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

**TEST-DRIVEN DEVELOPMENT ADALAH KEWAJIBAN MUTLAK. TANPA PENGECUALIAN.**

```
┌─────────────────────────────────────────────────────────────┐
│  ⚠️  KRITIS: TDD WAJIB UNTUK SELURUH PEKERJAAN              │
│                                                             │
│  Aturan ini berlaku untuk:                                  │
│  • Setiap implementasi fitur baru                           │
│  • Setiap perbaikan bug                                     │
│  • Setiap refactoring kode                                  │
│  • Setiap perubahan logika sekecil apa pun                  │
│                                                             │
│  DILARANG MENULIS KODE SEBELUM ADA TEST YANG GAGAL (RED)    │
└─────────────────────────────────────────────────────────────┘
```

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
1. `docs/requirements/PRD.md` — Pahami ruang lingkup dan batasan modul.
2. `docs/requirements/ACCEPTANCE_CRITERIA.md` & `docs/tasks/TASKS_BACKEND_FRONTEND.md` — Pahami kriteria penerimaan spesifik tugas yang dikerjakan.
3. `docs/architecture/DATABASE_SCHEMA.md` & `scripts/schema.sql` — Pahami struktur tabel dan kolom.
4. `dist/screens/*.html` — Periksa referensi UI visual yang sudah disiapkan di prototipe.

### 16.2 Task Planning: Breaking Down Milestones (MANDATORY)

- Pecah tugas menjadi unit-unit kecil yang independen dan dapat diselesaikan dalam 1 PR.
- Setiap tugas harus memiliki kriteria penerimaan yang jelas sesuai kode AC (misal `AC-MD-001.01`).
- Prioritas P0 (Security vulnerabilities / Data integrity) harus selalu diselesaikan terlebih dahulu.

### 16.4 Review Requirements (Score-Based Approval)

Setiap PR harus melalui peninjauan mendalam dengan skor rata-rata minimal **9.5 / 10** sebelum disetujui:

| Aspek Peninjauan | Fokus Evaluasi |
|------------------|----------------|
| **Kualitas Kode & Arsitektur** | Kepatuhan pada Next.js App Router, SOLID, DRY, dan type safety TypeScript. |
| **Kepatuhan TDD & Coverage** | Kelengkapan unit test, coverage >= 80%, edge cases tertangani. |
| **Kesesuaian UI/UX** | Sesuai desain prototype di `dist/` dan spesifikasi di `docs/design/UI_UX_SPECIFICATION.md`. |
| **Keamanan & Validasi** | Validasi Zod lengkap, RLS policy terpenuhi, penanganan file aman. |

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
- [ ] TDD Red-Green-Refactor telah dijalankan.
- [ ] `bun run typecheck` lolos tanpa error.
- [ ] `bun run lint` lolos tanpa error.
- [ ] `bun test` lolos (semua unit test berhasil).
- [ ] `bun run build` sukses.
- [ ] Tidak ada hardcoded credentials/secrets.
- [ ] Pesan commit mengikuti standar Conventional Commits.

---

**End of Document**
