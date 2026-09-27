# Arsitektur Dokumen: NEXT

Sistem NEXT menggunakan tumpukan teknologi modern untuk memastikan performa yang cepat, keamanan yang tinggi, dan skalabilitas di masa depan.

## 1. System Architecture Overview

```mermaid
graph TD
    Client[Next.js Client Components\nReact Hook Form, SWR/React Query]
    Server[Next.js Server Components\nAPI Routes, Middleware]
    Auth[Supabase Auth\nSession, JWT]
    DB[(Supabase PostgreSQL\nPostgREST, RLS)]
    Storage[Supabase Storage\nBucket: arsip, uploads]

    Client <-->|Fetch/Mutate| Server
    Client <-->|Client-side SDK| Auth
    Client <-->|Direct PostgREST via SDK| DB
    Client <-->|Upload/Download| Storage
    Server <-->|Server-side SDK| DB
    Server <-->|Verify Session| Auth
```

## 2. Tech Stack Detail
- **Framework:** Next.js 14+ (App Router)
- **Language:** TypeScript untuk type-safety end-to-end
- **Styling:** Tailwind CSS
- **UI Components:** shadcn/ui (berbasis Radix UI)
- **BaaS (Backend as a Service):**
  - **Auth:** Supabase Auth (Email/Password, Role-based)
  - **Database:** PostgreSQL (melalui Supabase Database)
  - **Storage:** Supabase Storage
- **Forms & Validation:** React Hook Form + Zod
- **Data Table:** TanStack Table v8
- **PDF/Excel Generation:** jsPDF / xlsx (Dapat dilakukan secara server-side menggunakan API route, atau client-side jika data memadai)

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
        [kelasId]/
          page.tsx
      operasional/
      arsip/
    api/
  components/
    ui/          # Komponen dari shadcn/ui
    forms/       # Form components terisolasi
    tables/      # Komponen tabel
    layouts/     # Header, Sidebar, dll
  lib/
    supabase/
      client.ts  # Supabase client untuk browser
      server.ts  # Supabase client untuk Server Components/API
      middleware.ts
    utils/
    validators/  # Skema validasi Zod
  types/         # Global TypeScript Interfaces/Types (termasuk Supabase Gen Types)
  hooks/         # Custom React Hooks
```

## 4. Authentication Flow
- Pengguna login melalui `/login` menggunakan **Supabase Auth** (Email/Password).
- Setelah sukses, Supabase membuat sesi yang disimpan dalam cookie.
- Sesi dikelola oleh Next.js Middleware (`middleware.ts`) untuk memproteksi rute `/dashboard` ke bawah. Jika sesi tidak valid, pengguna dilempar ke `/login`.
- Hak akses (Role) diverifikasi melalui JWT claims atau tabel profil (misal `users_role`).

## 5. State Management
- **Server Components:** Digunakan secara default untuk mengambil (fetching) data awal dengan performa maksimal dan SEO/metadata bila diperlukan. Data diambil melalui `lib/supabase/server.ts`.
- **Client Components:** Digunakan untuk form, interaktivitas, dan data yang harus di-update terus menerus. Menggunakan `SWR` atau `React Query` (opsional) untuk caching pada sisi client.

## 6. File Upload Architecture
- Terintegrasi dengan **Supabase Storage**.
- Setiap file arsip akan diunggah ke bucket spesifik, contoh: `arsip_bucket`.
- **Bucket Policies:** Hanya *Authenticated Users* dengan role spesifik yang bisa *Upload*. Semua pengguna *Authenticated* di kelas tersebut dapat *Read*.
- Validasi sisi *Client* menggunakan Zod (ukuran maksimal 5MB, format PDF/Excel).

## 7. PDF/Excel Generation Strategy
- **PDF Generation:** Untuk DHK/DHU dan Rekap Nilai menggunakan kombinasi `jsPDF` dan `html2canvas` di client-side untuk render UI yang kompleks, atau API route yang merender PDF dari template HTML di sisi server.
- **Excel Export/Import:** Menggunakan library `xlsx` pada sisi client untuk membaca (import template) dan membuat (generate Excel report) file, sehingga beban parsing tidak berada di server.

## 8. Deployment Architecture
- **Frontend/BFF:** Vercel (mendukung penuh kemampuan App Router Next.js 14).
- **Backend/Database/Auth:** Supabase Cloud (Managed PostgreSQL).

## 9. Security Considerations
- **Row Level Security (RLS):** Diberlakukan pada tingkat database di Supabase, memastikan mahasiswa hanya dapat melihat data nilainya sendiri, dan dosen hanya pada kelas yang diajarnya.
- **Input Validation:** Zod digunakan untuk mencegah data yang salah di-input, baik di form UI maupun API route.
- **File Upload Security:** Supabase Storage policies dikonfigurasi agar mencegah unggahan skrip berbahaya. Format divalidasi dan ukurannya dibatasi.
- **CSRF & XSS:** Next.js secara default melindungi dari XSS, Cookie SameSite=Lax/Strict, dan CORS dikendalikan secara server-side.
