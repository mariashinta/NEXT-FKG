# 02. Arsitektur Sistem

## 2.1 Gaya arsitektur

Modular monolith dalam satu repo dan satu aplikasi Next.js. Delapan modul memiliki antarmuka internal yang eksplisit dan memakai PostgreSQL bersama. Perubahan lintas kelas dan nilai dapat memakai transaksi yang sama. Supabase Auth dan SeaweedFS tetap proses lokal tersendiri. Rancangan ini menjaga aturan domain di satu tempat dan memusatkan pemulihan operasi berkas di Arsip.

```mermaid
flowchart LR
  Browser["Browser Administrator"] --> Next["Next.js App Router"]
  Next --> Identity["Identitas & Akses"]
  Next --> Domain["Data Master · Kelas · Nilai · Arsip · Dokumen · Dasbor · Operasi"]
  Identity --> Auth["Supabase Auth"]
  Domain --> Identity
  Domain --> DB["PostgreSQL 17"]
  Domain --> S3["SeaweedFS, bucket privat"]
```

## 2.2 Alur permintaan

Server Components membaca data melalui antarmuka modul. Server Actions menangani mutasi form. Route Handlers menangani multipart, pratinjau atau unduhan berkas, dan operasi sistem. Komponen klien menangani draft, interaksi, dan parameter URL. Validasi, otorisasi, dan mutasi otoritatif berjalan di server.

```mermaid
sequenceDiagram
  participant UI as Browser
  participant App as Page, Action, atau Route Handler
  participant Auth as Identitas & Akses
  participant Module as Modul pemilik
  participant DB as PostgreSQL
  UI->>App: Permintaan + cookie sesi
  App->>Auth: Verifikasi pengguna dan akses
  Auth-->>App: Konteks Administrator
  App->>Module: Operasi tervalidasi
  Module->>DB: Query atau transaksi dengan konteks akses
  DB-->>Module: Data atau kegagalan
  Module-->>App: Hasil operasi
  App-->>UI: Data, berkas, atau kesalahan terstruktur
```

Untuk Arsip, transaksi singkat mencatat operasi dan memublikasikan hasil. Panggilan objek terjadi di antara transaksi tersebut. Saat respons penyimpanan ambigu atau server terhenti, catatan operasi mengarahkan pemulihan. Lihat [kontrak Arsip](12-archive-storage.md).

## 2.3 Topologi lokal

```mermaid
flowchart TB
  subgraph Host["Mesin pengembang / penguji"]
    UI["Browser lokal"] -->|loopback| App["Node.js + Next.js"]
    App -->|koneksi server| DB
    App -->|Auth HTTP| Auth
    App -->|S3 HTTP| Seaweed
    subgraph Supabase["Supabase CLI + Docker"]
      Auth["Supabase Auth"] --> DB["PostgreSQL 17"]
    end
    subgraph Compose["Docker Compose"]
      Seaweed["SeaweedFS + gateway S3"]
    end
  end
```

Stack kerja dan stack uji memakai konfigurasi, port, proyek Supabase, serta volume dan bucket SeaweedFS terpisah. Semua listener lokal dibatasi ke host loopback atau jaringan container yang privat. Jenis build uji menentukan registrasi rute reset. Lihat [konfigurasi](11-environment-configuration.md).

## 2.4 Peta modul

| Modul | Data atau aturan yang dimiliki | Antarmuka yang dipakai |
| --- | --- | --- |
| Identitas & Akses | Sesi, identitas, peran aplikasi | Supabase Auth dan `profiles` |
| Data Master | Program Studi, Semester, Mata Kuliah, Mahasiswa, Dosen, impor | Identitas untuk konteks akses |
| Kelas | Nama Kelas, roster aktif, penugasan | Data Master |
| Nilai | Validasi dan konversi, lembar serta batch nilai | Kelas |
| Dokumen Operasional | Proyeksi data dokumen dan render | Kelas, Nilai |
| Arsip | Riwayat, kelengkapan, operasi objek | Kelas, penyimpanan S3 |
| Dasbor | Agregasi baca operasional | Data Master, Kelas, Arsip |
| Operasi Sistem | Health dan pemulihan stack uji | Probe integrasi, runner migrasi/seed, adapter reset |

Impor lintas modul memakai antarmuka publik server. Pemilik menentukan makna data dan operasi. Pemanggil meneruskan konteks akses dan bila diperlukan konteks transaksi, termasuk untuk proyeksi baca yang memakai satu snapshot data. Diagram dependensi per port dan kontrak operasi ada di [Definisi Modul](05-module-definitions.md).
