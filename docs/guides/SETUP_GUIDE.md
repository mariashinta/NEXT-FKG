# Panduan Setup Proyek: NEXT

Panduan ini berisi langkah demi langkah untuk menginisialisasi proyek NEXT menggunakan Next.js, Bun, Supabase, dan Drizzle ORM.

## 1. Prerequisites
Pastikan perangkat lunak berikut telah terinstal pada mesin lokal:
- Node.js (Minimal versi 18.17 atau versi LTS terbaru)
- Bun (disarankan sebagai runtime dan package manager: [https://bun.sh](https://bun.sh))
- Akun Supabase (daftar di [https://supabase.com](https://supabase.com))

## 2. Inisialisasi Proyek Next.js
Jalankan perintah berikut untuk menginisialisasi proyek Next.js 14+ dengan App Router menggunakan Bun:

```bash
bun create next-app . \
  --typescript \
  --tailwind \
  --eslint \
  --app \
  --src-dir \
  --import-alias "@/*" \
  --use-bun
```

## 3. Instalasi Dependencies

Instal pustaka utama untuk Supabase, Drizzle ORM, form validation, data table, PDF/Excel, dan utilitas:

```bash
# BaaS (Auth) & Object Storage (MinIO / S3)
bun add @supabase/supabase-js @supabase/ssr @aws-sdk/client-s3 @aws-sdk/s3-request-presigner

# Database & ORM (Koneksi ke Supabase PostgreSQL)
bun add drizzle-orm postgres

# Forms & Validation
bun add react-hook-form @hookform/resolvers zod

# Data Table & URL Query State
bun add @tanstack/react-table nuqs

# Dokumen Cetak & Excel Processing
bun add @react-pdf/renderer exceljs

# UI & Styling Utilitas
bun add lucide-react clsx tailwind-merge date-fns

# Dev Dependencies (Drizzle CLI & Testing Suite)
bun add -d drizzle-kit @types/postgres vitest @vitejs/plugin-react @testing-library/react @testing-library/jest-dom jsdom @playwright/test
```

## 4. Setup Proyek Supabase
1. Login ke Dashboard Supabase.
2. Buat proyek baru dengan nama `next-fkg`.
3. Catat kredensial berikut dari menu **Project Settings > API**:
   - `Project URL`
   - `anon / public API Key`
4. Buka menu **Project Settings > Database** dan catat:
   - **Connection string URI** untuk **Transaction Pooler** (Port 6543 / mode transaction).
   - **Connection string URI** untuk **Direct Connection** (Port 5432 / session).

## 5. Konfigurasi Environment Variables
Buat file `.env.local` pada direktori *root* (di luar folder `src/`) dan isi dengan konfigurasi Supabase dan PostgreSQL:

```env
# Supabase Auth & Storage (Client-Safe)
NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>

# Drizzle ORM Database Connection (Server-Only, Jangan gunakan prefix NEXT_PUBLIC_)
# Gunakan Supavisor Transaction Pooler (Port 6543) untuk Server Actions di Vercel / Serverless
DATABASE_URL=postgresql://postgres.<project-ref>:<db-password>@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true

# Gunakan Direct URL (Port 5432) khusus untuk menjalankan migrasi Drizzle CLI
DIRECT_URL=postgresql://postgres.<project-ref>:<db-password>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres

# Object Storage (MinIO S3-Compatible, Server-Only)
STORAGE_ENDPOINT=http://127.0.0.1:9000
STORAGE_ACCESS_KEY=minioadmin
STORAGE_SECRET_KEY=miniopassword
STORAGE_BUCKET=arsip-bucket
STORAGE_REGION=us-east-1
STORAGE_USE_SSL=false
```

## 6. Konfigurasi Drizzle ORM di Next.js

### 6.1. Drizzle Config (`drizzle.config.ts`)
Buat file `drizzle.config.ts` pada root direktori:

```typescript
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/lib/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DIRECT_URL || process.env.DATABASE_URL!,
  },
});
```

### 6.2. Inisialisasi Klien Drizzle (`src/lib/db/index.ts`)
Buat koneksi pooler menggunakan `postgres-js`:

```typescript
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

const connectionString = process.env.DATABASE_URL!;

// Menonaktifkan prefetch untuk kompatibilitas transaction pooler (pgbouncer/supavisor)
const client = postgres(connectionString, { prepare: false });

export const db = drizzle(client, { schema });
```

### 6.3. Skema TypeScript (`src/lib/db/schema.ts`)
Definisikan tabel, enum, dan relasi Drizzle sesuai dengan [docs/architecture/DATABASE_SCHEMA.md](file:///Users/gaudentiusgiden/dev/explore-dev/NEXT-FKG/docs/architecture/DATABASE_SCHEMA.md).

## 7. Setup Supabase Client (Auth & Storage)

Buat folder struktur utilitas klien, server, dan middleware untuk keperluan autentikasi dan upload berkas:

**Client (`src/lib/supabase/client.ts`):**
```typescript
import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
```

**Server (`src/lib/supabase/server.ts`):**
Gunakan `createServerClient` dari `@supabase/ssr` dengan penanganan cookie Next.js untuk Server Actions & Middleware.

**Middleware (`src/middleware.ts`):**
Gunakan helper Supabase untuk *refresh session* dan mengarahkan pengguna yang belum login ke `/login`.

## 8. Setup Tailwind + shadcn/ui

Inisialisasi `shadcn/ui`:
```bash
bun x shadcn-ui@latest init
```
Pilih konfigurasi default (gaya: New York, base color: Slate, CSS variables: Yes).

Tambahkan komponen UI pendukung:
```bash
bun x shadcn-ui@latest add button input form label table dialog select dropdown-menu sheet badge tabs toast
```

## 9. Run Database Migration & Trigger
1. Buka **SQL Editor** pada Supabase Dashboard dan jalankan isi file `scripts/schema.sql`.
   * Skrip ini akan membuat tabel, tipe ENUM, index, trigger auto-calculate nilai huruf (BR-005), trigger single active semester (BR-001), dan trigger 1 PJMK per kelas (BR-002).
2. Jalankan push Drizzle Kit untuk sinkronisasi schema TypeScript (opsional):
   ```bash
   bun x drizzle-kit introspect # Atau drizzle-kit push
   ```

## 10. Setup Object Storage (MinIO / Supabase Storage)

### Opsi A: Menggunakan MinIO (Rekomendasi On-Premise / Dev)
1. Jalankan container MinIO menggunakan Docker Compose yang telah disediakan di root:
   ```bash
   docker compose up -d
   ```
2. Container `minio-init` akan secara otomatis membuat bucket `arsip-bucket` (Private).
3. Akses MinIO Web Console di [http://localhost:9001](http://localhost:9001) dengan username `minioadmin` dan password `miniopassword`.

### Opsi B: Menggunakan Supabase Storage (Alternatif Full-Cloud)
1. Di Dashboard Supabase, buka menu **Storage**.
2. Klik **New Bucket**, beri nama `arsip-bucket`.
3. Set bucket sebagai **Private**.
4. Tambahkan Policy agar pengguna terautentikasi (Administrator) dapat melakukan operasi `Insert`, `Select`, `Update`, dan `Delete`.

## 11. Run Seed Data
Lewat **SQL Editor** pada Supabase Dashboard, jalankan data inisialisasi awal dari `scripts/seed.sql`.

## 12. Create Admin User
1. Di Dashboard Supabase, buka menu **Authentication > Users**.
2. Klik **Add User** > **Create New User**.
3. Masukkan email dan password untuk akun Administrator Akademik (misal `admin@fkg.ac.id`).
4. Hubungkan ID user auth tersebut ke tabel `profiles`:
```sql
INSERT INTO profiles (id, full_name, email, role)
VALUES ('<UUID-DARI-AUTH-USERS>', 'Administrator Akademik FKG', 'admin@fkg.ac.id', 'admin');
```

## 13. Run Development Server

Jalankan server pengembangan:
```bash
bun run dev
```
Buka browser dan akses [http://localhost:3000](http://localhost:3000).

## 14. Testing Checklist
- [ ] Koneksi database via Drizzle ORM berhasil mengambil data master (`db.query.programStudi.findMany()`).
- [ ] Form Auth Login Supabase berhasil menetapkan *session cookie* dengan benar.
- [ ] Proteksi `middleware.ts` berhasil mengalihkan akses rute `/dashboard` tanpa sesi kembali ke `/login`.
- [ ] Komponen shadcn/ui me-render dengan baik dan presisi sesuai prototipe di `dist/screens/`.
- [ ] Fitur *Storage Upload* berhasil mengunggah berkas dummy PDF/PNG < 5MB ke `arsip-bucket` (MinIO / Supabase Storage).
- [ ] URL Search Params (`nuqs`) pada TanStack Table bekerja saat paginasi dan filter diubah.
- [ ] Unit testing Vitest berjalan lancar: `bun test`.
