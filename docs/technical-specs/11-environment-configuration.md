# 11. Konfigurasi Lingkungan

## 11.1 Lingkungan

| Lingkungan | Penggunaan | Penyimpanan | Reset HTTP |
| --- | --- | --- | --- |
| `local` | Pengembangan dan data kerja lokal | Proyek Supabase, port dan bucket lokal tersendiri | Absen |
| `test` | Tes integrasi, E2E, dan QA lokal | Proyek Supabase, port, volume dan bucket uji tersendiri | Tersedia pada build uji yang diaktifkan |
| `production` | Profil build untuk verifikasi batas rute | Target infrastruktur diputuskan pada fase deployment | Absen |

Stack kerja memakai project `next-fkg`, app port `3000`, API `54321`, PostgreSQL `54322`, dan S3 `8333`. Stack test memakai project `next-fkg-test`, app port `3100`, API `55321`, PostgreSQL `55322`, dan S3 `8334`. Konfigurasi test berada di `test/stack/supabase/`; Compose memakai project/profile dan volume terpisah. Pin major PostgreSQL 17. Bind listener host ke loopback atau jaringan container privat. SeaweedFS membuat bucket privat secara idempoten dan hanya pada respons `404`; error koneksi atau otorisasi bukan dianggap bucket hilang. [Konfigurasi Supabase CLI](https://supabase.com/docs/guides/local-development/cli/config)

## 11.2 Variabel konfigurasi target

| Variabel | Konsumen | Lokal | Uji | Profil produksi |
| --- | --- | --- | --- | --- |
| `APP_ENV` | Server dan build | `local` | `test` | `production` |
| `APP_ORIGIN` | Server | Origin loopback kerja | Origin loopback uji | Origin dari konfigurasi deployment |
| `APP_TIME_ZONE` | Server | `Asia/Jakarta` | `Asia/Jakarta` | `Asia/Jakarta` |
| `APP_PORT` | Launcher | Port kerja | Port lain untuk uji | Dari target runtime |
| `DATABASE_URL` | Server | URL role runtime lokal | URL role runtime uji | Secret runtime |
| `DATABASE_MIGRATION_URL` | Runner migrasi/seed | URL role migrasi lokal | URL role migrasi uji | Secret runner |
| `DATABASE_BOOTSTRAP_URL` | Runner provisioning role lokal | URL bootstrap berhak membuat role | URL bootstrap pada stack uji terisolasi | Absen |
| `ARCHIVE_RECONCILER_DATABASE_URL` | Pemulihan Arsip | URL role terbatas lokal | URL role terbatas uji | Secret worker |
| `SUPABASE_URL` | Server dan runner | Endpoint Auth kerja | Endpoint Auth uji | Endpoint Auth terkonfigurasi |
| `SUPABASE_PUBLISHABLE_KEY` | Server | Kunci proyek kerja | Kunci proyek uji | Kunci proyek terkonfigurasi |
| `SUPABASE_AUTH_ADMIN_KEY` | Runner seed akun Auth | Secret server lokal | Secret server uji | Absen |
| `S3_ENDPOINT` | Server | Gateway SeaweedFS kerja | Gateway SeaweedFS uji | Endpoint penyimpanan terkonfigurasi |
| `S3_REGION` | Adapter S3 | Region konfigurasi gateway | Region konfigurasi gateway uji | Region terkonfigurasi |
| `S3_FORCE_PATH_STYLE` | Adapter S3 | `true` | `true` | Sesuai adapter |
| `S3_BUCKET` | Server | Bucket arsip kerja | Bucket arsip uji | Bucket privat |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Server | Kredensial bucket kerja | Kredensial bucket uji | Secret runtime |
| `S3_PROVISIONER_ACCESS_KEY_ID`, `S3_PROVISIONER_SECRET_ACCESS_KEY` | Skrip lokal provisioning, dari `.env.provisioner.local` atau `.env.test.provisioner.local` | Admin SeaweedFS kerja untuk membuat bucket | Admin SeaweedFS test untuk membuat bucket | Tidak dipasang pada proses aplikasi |
| `ENABLE_RESET_API` | Build dan runtime reset | `false` | `true` pada build uji khusus | `false` atau absen |
| `RESET_API_TOKEN` | Rute reset | Absen | Token operator, server-only | Absen |
| `RESET_STACK_ID` | Rute reset | Absen | Identitas unik stack uji | Absen |
| `RESET_CONTROL_DATABASE_URL` | Operasi Sistem uji | Absen | URL role kontrol reset | Absen |
| `RESET_S3_ACCESS_KEY_ID`, `RESET_S3_SECRET_ACCESS_KEY` | Adapter reset | Absen | Kredensial pengosongan bucket uji | Absen |
| `DEV_SEED_ADMIN_EMAIL`, `DEV_SEED_ADMIN_PASSWORD` | Runner seed dev | Kredensial sintetis dari env | Absen | Absen |
| `QA_SEED_ADMIN_EMAIL`, `QA_SEED_ADMIN_PASSWORD` | Runner seed QA | Absen | Kredensial sintetis dari env | Absen |

Pemilihan seed pada reset berasal dari body. Pemanggilan CLI mengambil pilihan dari argumen `--profile`. Validasi build dan runtime memakai skema sesuai lingkungan. Konfigurasi stack memeriksa port, APP_ENV, URL loopback, nama bucket, dan kredensial sebelum layanan lokal dijalankan. File contoh dapat berisi nilai sintetis; kredensial lokal nyata tinggal di env yang diabaikan Git. Skrip renderer menulis konfigurasi IAM ke `.local/` dengan mode file privat. Kredensial provisioner disimpan pada file environment terpisah yang hanya dimuat skrip renderer dan pembuat bucket; proses aplikasi tidak membacanya.

## 11.3 Registrasi dan isolasi reset

Sumber rute uji disiapkan ke pohon route sebelum build hanya untuk kombinasi `APP_ENV=test` dan `ENABLE_RESET_API=true`. Build memakai staging bersih agar sumber rute uji dari build sebelumnya tidak ikut terbawa. Build produksi menolak konfigurasi reset aktif dan verifikasi memeriksa route manifest serta respons `404` pada `POST /admin/reset-state`.

Rute reset memeriksa listener loopback, host tujuan, Origin bila ada, dan token pada runtime. Identitas stack dibandingkan dengan marker provisioning yang disimpan di skema kontrol uji dan konfigurasi proyek/bucket yang diizinkan. Sebelum operasi, cocokkan target DB runtime dengan target migrasi, target proyek Auth dengan konfigurasi uji, serta bucket dengan namespace stack. Kegagalan validasi menolak reset sebelum mutasi. Kredensial stack kerja dan uji terpisah. Lihat [kontrak reset](05-module-definitions.md#592-post-adminreset-state).
