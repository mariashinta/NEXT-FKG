# Panduan Setup Proyek: NEXT

Panduan ini berisi langkah demi langkah untuk menginisialisasi proyek NEXT dari nol menggunakan Next.js dan Supabase.

## 1. Prerequisites
Pastikan perangkat lunak berikut telah terinstal:
- Node.js (Minimal versi 18.17 atau yang terbaru)
- Package manager: npm, yarn, atau pnpm (disarankan)
- Akun Supabase (daftar di [https://supabase.com](https://supabase.com))

## 2. Inisialisasi Proyek Next.js
Buka terminal dan jalankan perintah berikut untuk membuat proyek baru menggunakan Next.js 14+ dengan pengaturan App Router:

```bash
npx create-next-app@latest next-fkg \
  --typescript \
  --tailwind \
  --eslint \
  --app \
  --src-dir \
  --import-alias "@/*" \
  --use-pnpm
```

Masuk ke dalam folder direktori:
```bash
cd next-fkg
```

## 3. Instalasi Dependencies

Instal paket-paket Supabase, form validator, ikon, table, dan utilitas pendukung.

```bash
pnpm add @supabase/supabase-js @supabase/ssr
pnpm add react-hook-form @hookform/resolvers zod
pnpm add @tanstack/react-table
pnpm add jspdf jspdf-autotable xlsx
pnpm add lucide-react clsx tailwind-merge date-fns
```

## 4. Setup Proyek Supabase
1. Login ke Dashboard Supabase.
2. Buat proyek baru dengan nama `next-fkg`.
3. Catat `Project URL` dan `API Key (anon/public)` yang ada pada halaman **Settings > API**.

## 5. Konfigurasi Environment Variables
Buat file `.env.local` pada direktori *root* (di luar folder `src/`) dan isi dengan URL dan Key dari Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
```

## 6. Setup Supabase Client di Next.js

Buat folder struktur utilitas klien, server, dan middleware:

**Client (`src/lib/supabase/client.ts`):**
```typescript
import { createBrowserClient } from '@supabase/ssr'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
```

**Server (`src/lib/supabase/server.ts`):**
(Lihat dokumentasi Supabase SSR untuk contoh setup `createServerClient` yang menangani cookies Next.js)

**Middleware (`src/middleware.ts`):**
(Gunakan helper Supabase untuk *refresh session* dan me-routing user jika belum login)

## 7. Setup Tailwind + shadcn/ui

Inisialisasi `shadcn/ui`:
```bash
npx shadcn-ui@latest init
```
Pilih konfigurasi default (misal gaya: New York, base color: Slate, CSS variables: Yes).

Tambahkan komponen dasar (misal button dan input):
```bash
npx shadcn-ui@latest add button input form label table dialog select
```

## 8. Run Database Migration
Buka **SQL Editor** pada Supabase Dashboard dan jalankan *script* skema awal database untuk membuat tabel master data seperti `program_studi`, `tahun_ajaran`, `mahasiswa`, `dosen`, `kelas`, `nilai`, dan `arsip`. Pastikan juga mengaktifkan **Row Level Security (RLS)** pada setiap tabel jika diperlukan.

## 9. Setup Storage Bucket
1. Di Dashboard Supabase, pergi ke menu **Storage**.
2. Klik **New Bucket**, beri nama `arsip_bucket`.
3. Tambahkan Policy agar *Authenticated Users* dapat melakukan operasi *Insert/Select/Update*.

## 10. Run Seed Data
Lewat **SQL Editor** jalankan data inisialisasi awal (*seed data*):
```sql
INSERT INTO program_studi (kode, nama) VALUES
('S2-IKG', 'S2 Ilmu Kedokteran Gigi'),
('SP-KG', 'Spesialis Konservasi Gigi');

INSERT INTO tahun_ajaran (nama, semester, is_active) VALUES
('2023/2024', 'Ganjil', true);
```

## 11. Create Admin User
1. Di Dashboard Supabase, pergi ke menu **Authentication > Users**.
2. Klik **Add User** > **Create New User**.
3. Masukkan email dan password untuk akun admin.
4. (Opsional) tambahkan role 'admin' di dalam tabel `users_roles` berdasarkan UUID dari pengguna yang baru dibuat.

## 12. Run Development Server

Jalankan server *development*:
```bash
bun run dev
```
Buka browser dan akses [http://localhost:3000](http://localhost:3000).

## 13. Testing Checklist
- [ ] Cek koneksi Supabase (`client.ts` berhasil membaca data publik).
- [ ] Pastikan form Auth Login bisa me-set *session cookie* dengan benar.
- [ ] Test proteksi `middleware.ts` dengan mengakses halaman `/dashboard` tanpa login (harus *redirect* ke `/login`).
- [ ] Test UI komponen dengan shadcn/ui dapat me-render dengan baik (tidak ada _styling broken_).
- [ ] Test _Storage Upload_ (coba upload file dummy di dashboard admin).
