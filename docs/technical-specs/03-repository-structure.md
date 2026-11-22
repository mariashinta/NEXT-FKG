# 03. Struktur Repositori

## 3.1 Tata letak target

```text
NEXT-FKG/
├── docs/technical-specs/           # Paket ini
├── docs/business/                  # Cerita pengguna, sprint, dan AC
├── docs/templates/                 # Bentuk dokumen cetak dan templat impor
├── dist/                           # Prototipe HTML untuk acuan interaksi
├── scripts/                        # Skrip proyek dan SQL awal sebagai referensi
├── supabase/config.toml            # Konfigurasi stack PostgreSQL dan Auth lokal
├── docker-compose.yml              # Konfigurasi SeaweedFS lokal pada implementasi
├── src/
│   ├── app/                        # Layout, route, action dekat page, dan handler HTTP
│   ├── modules/
│   │   ├── identity/               # Identitas & Akses
│   │   ├── master-data/            # Data Master
│   │   ├── classes/                # Kelas
│   │   ├── grades/                 # Nilai
│   │   ├── operational-documents/  # Dokumen Operasional
│   │   ├── archive/                # Arsip
│   │   ├── dashboard/              # Dasbor
│   │   └── system-operations/      # Operasi Sistem
│   ├── components/ui/              # Komponen dasar shadcn/ui
│   └── server/
│       ├── config/                 # Validasi konfigurasi server
│       └── db/
│           ├── migrations/         # Migrasi SQL dan ledger Drizzle
│           └── seeds/              # Seed dev dan QA
├── test/e2e/                       # Alur lintas fitur di browser
├── package.json                    # Skrip, dependensi, dan versi Bun
└── bun.lock                        # Resolusi dependensi yang direproduksi
```

## 3.2 Penempatan tanggung jawab

Antarmuka server publik setiap modul diekspor melalui entry point modul. Implementasi, query, dan tabel Drizzle milik modul diakses dari dalam modul tersebut. Konfigurasi Drizzle menyatukan definisi skema untuk migrasi. Layer `app/` menerjemahkan request dan hasil modul ke interaksi HTTP atau UI. Tipe presentasi yang aman untuk browser dipisahkan dari dependensi server di modul pemilik.

Unit test dan tes komponen diletakkan di dekat modul. Tes yang memakai PostgreSQL, Supabase Auth, atau SeaweedFS menunjuk ke stack uji khusus. Rute khusus reset berasal dari entry point uji saat build. Tata letak dasar `app/` hanya berisi rute yang tersedia secara umum. Kontrak build ada di [Konfigurasi Lingkungan](11-environment-configuration.md).
