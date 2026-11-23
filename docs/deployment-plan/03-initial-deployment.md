# 03. Menyiapkan stack lokal

## Prasyarat

1. Sediakan Git, Node.js 24.22.3, Bun 1.4.5, dan Docker dengan Compose plugin atau runtime kompatibel.
2. Checkout repo dan masuk ke root `NEXT-FKG`.
3. Pastikan port stack kerja dan test yang tercantum pada [lingkungan](01-environments.md) tersedia.

## Menyiapkan environment

Buat file lokal jika belum ada:

```bash
test -f .env.local || cp .env.example .env.local
test -f .env.test.local || cp .env.test.example .env.test.local
test -f .env.provisioner.local || cp .env.provisioner.example .env.provisioner.local
test -f .env.test.provisioner.local || cp .env.test.provisioner.example .env.test.provisioner.local
bun install --frozen-lockfile
```

Kredensial pada file contoh bersifat sintetis dan hanya ditujukan untuk loopback. File environment lokal diabaikan Git. Kredensial provisioner dipisah dari environment aplikasi dan hanya dimuat untuk merender konfigurasi SeaweedFS atau membuat bucket. Supabase CLI 3.2.0 terpasang dari dependency yang dikunci pada `package.json` dan `bun.lock`.

## Memulai layanan kerja

```bash
bun run services:work:start
bun run dev
```

Skrip memvalidasi environment, membuat konfigurasi SeaweedFS privat ke `.local/`, memastikan Docker network `next-fkg-work-loopback` mengikat published ports ke `127.0.0.1`, menjalankan Compose profile `work`, membuat bucket `arsip-fkg` jika storage mengonfirmasi `404`, memverifikasi put/get/checksum/delete dengan kredensial runtime, lalu memulai layanan DB/Auth Supabase kerja. Endpoint S3 adalah `http://127.0.0.1:8333`.

## Memulai stack pengujian

Setelah stack hidup, ikuti [provisioning PostgreSQL dan Auth](../guides/SETUP_GUIDE.md#4-postgresql-auth-dan-profil-administrator) sebelum menjalankan tes stack.

```bash
bun run services:test:start
```

Stack uji memakai konfigurasi Supabase `test/stack/supabase/config.toml`, network `next-fkg-test-loopback`, API port `55321`, PostgreSQL port `55322`, project ID `next-fkg-test`, Compose project `next-fkg-test`, bucket `arsip-fkg-test`, dan endpoint S3 `http://127.0.0.1:8334`.

Untuk membuka aplikasi dengan environment uji:

```bash
bun --env-file=.env.test.local run dev:test
```

Health aplikasi tersedia di `/health` dan memeriksa PostgreSQL, Auth, dan SeaweedFS dari konfigurasi environment yang dipakai proses tersebut.

## Menghentikan stack

Hentikan layanan tanpa menghapus volumenya:

```bash
bunx supabase stop
docker compose --env-file .env.local -p next-fkg-work --profile work down
bunx supabase --workdir test/stack stop
docker compose --env-file .env.test.local -p next-fkg-test --profile test down
```

`docker compose down` tanpa `-v` mempertahankan volume. Penghapusan volume menghapus data lokal dan tidak menjadi langkah pembaruan rutin.

## Batas deployment aplikasi

Perintah di atas menyiapkan dependensi lokal; belum ada image aplikasi, deployment, domain, reverse proxy, atau sertifikat TLS. Backend Auth dan guard sesi tersedia; wiring UI Masuk/Keluar masih tercatat di FE-S1-02. Repository fitur bisnis dan alur S3 aplikasi belum terintegrasi penuh. Migrasi Drizzle lokal mengatur identitas, master data, kelas, peserta, dan penugasan; SQL di `scripts/` tetap menjadi referensi awal.
