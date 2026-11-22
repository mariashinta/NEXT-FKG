# 04. Stack Teknologi

## 4.1 Runtime, aplikasi, dan UI

| Komponen | Teknologi | Alasan |
| --- | --- | --- |
| Runtime | Node.js 24.x LTS | Runtime tunggal untuk aplikasi dan skrip database |
| Paket dan skrip | Bun | Satu package manager dan lockfile. Skrip server memanggil Node secara eksplisit |
| Bahasa | TypeScript 6.x, `strict` | Tipe lintas layer serta validasi runtime di batas input |
| Framework | Next.js 16.x App Router dan React yang kompatibel | Render server, Server Actions, dan Route Handlers dalam satu aplikasi |
| Validasi | Zod | Skema untuk data form, parameter, dan konfigurasi |
| UI | Tailwind CSS dan komponen shadcn/ui | Layout responsif dan komponen interaktif |
| Form dan tabel | React Hook Form, TanStack Table, `nuqs` | Draft form, tabel data, filter dan paginasi pada URL |
| Dokumen | CSS print, `@react-pdf/renderer`, ExcelJS | Print HTML, PDF yang dapat diunduh, workbook XLSX |
| Impor | ExcelJS dan pembaca CSV UTF-8 | Pembacaan lembar kerja atau CSV dan laporan per baris |

Rujukan versi dan pola aplikasi. [Node.js Releases](https://nodejs.org/en/about/previous-releases) · [TypeScript 6.0](https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/) · [Next.js App Router](https://nextjs.org/docs/app/getting-started/installation)

## 4.2 Data, keamanan, dan infrastruktur

| Komponen | Teknologi | Alasan |
| --- | --- | --- |
| DB | PostgreSQL 17.x melalui stack Supabase CLI lokal | Constraint relasional, transaksi bersama, dan RLS |
| Data layer | Drizzle ORM, Drizzle Kit, dan driver `postgres` | Query bertipe dan migrasi dengan ledger |
| Autentikasi | Supabase Auth lokal dan `@supabase/ssr` | Login email dan kata sandi serta sesi berbasis cookie |
| Berkas arsip | SeaweedFS privat melalui antarmuka S3 dan AWS SDK S3 | Penyimpanan objek terpisah dengan adapter yang dapat diganti |
| Infrastruktur | Supabase CLI dan Docker Compose | Stack pengembangan dan pengujian yang terisolasi |

Versi database ditetapkan saat konfigurasi stack Supabase. [Referensi Supabase CLI](https://supabase.com/docs/guides/local-development/cli/config)

## 4.3 Verifikasi

| Komponen | Teknologi | Alasan |
| --- | --- | --- |
| Unit dan integrasi | Vitest | Aturan domain, data, dan pemulihan |
| Interaksi UI | Testing Library | Validasi, keadaan kosong, dan draft |
| Uji browser | Playwright | Alur Administrator, akses, ekspor, dan pengujian stack |
| Pemeriksaan kode | TypeScript, oxlint dengan plugin anti-slop, oxfmt | Type check, lint dengan kompleksitas siklomatik maksimum 10, dan format |
| Build | Next.js dengan Webpack dan skrip Bun | Build produksi dan pendaftaran rute reset hanya pada build uji |

## 4.4 Penguncian versi

Major inti ditetapkan di atas. Pada scaffold pertama, pilih versi patch yang saling kompatibel, kunci versi langsung dalam manifest, dan simpan `bun.lock`. Pin versi Bun, Node, dan Supabase CLI pada konfigurasi toolchain serta tag atau digest SeaweedFS pada Compose. Build dan pengujian memakai instalasi dari lockfile. Uji ulang build, auth, migrasi, endpoint S3, dan keluaran dokumen setelah upgrade. Scaffold sudah mengunci versi paket pada `package.json` dan `bun.lock`, serta Node/Bun pada berkas versi di root. Versi Supabase CLI dan image layanan target masih perlu dipin.

## 4.5 Pilihan untuk fase berikutnya

| Teknologi | Kondisi evaluasi |
| --- | --- |
| Cache terdistribusi atau antrean umum | Pengukuran lokal menunjukkan kebutuhan pemrosesan yang melampaui alur sinkron dan pemulihan Arsip |
| Adapter penyimpanan S3 lain | Target infrastruktur berubah atau kapasitas penyimpanan memerlukan migrasi |
| API untuk konsumen eksternal | Muncul konsumen di luar Next.js dengan kontrak dan akses tersendiri |
