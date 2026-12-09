# 06. Reset database dan data lokal

## Lingkungan dan izin reset

| Lingkungan | Reset database | Seed | Keadaan saat ini |
| --- | --- | --- | --- |
| Lokal development | Tidak tersedia sebagai perintah reset | Profil Administrator sintetis `dev` | Migrasi lokal mencakup profil, master data, kelas, peserta, dan penugasan |
| Test atau QA | `POST /admin/reset-state` (build uji saja) dan pembersihan stack manual | Profil Administrator sintetis `qa` dan fixture tes | Stack terisolasi dengan reset stateful ber-lock eksklusif (`quiescing` hingga `verification`) |
| SIT atau UAT | Tidak tersedia | Tidak ada | Stack tidak dikonfigurasi |
| Produksi | **Dilarang** | Tidak ada | Belum ada deployment produksi |

Isolasi build uji, provisioning `app_reset_control` beserta tabel marker `ops.reset_state`, identitas reset bucket `test-archive-reset`, validasi pra-mutasi (`loopback`, `origin`, token, input, target DB/Auth/bucket, dan `RESET_STACK_ID`), lock eksklusif reset, jeda permit kerja terpadu, serta eksekusi fase reset stateful (`quiescing`, `database`, `auth`, `storage`, `seeding`, `verification`) untuk `POST /admin/reset-state` sudah tersedia pada build uji. Jika satu fase gagal sebagian, state `maintenance` dan fase aktif dipertahankan di `ops.reset_state` sehingga permintaan ulang dengan seed yang sama dapat melanjutkan proses pemulihan secara idempoten.

## Definisi keadaan awal

Keadaan awal berarti skema pada migrasi Drizzle terbaru beserta profil Administrator sintetis `dev` atau `qa`. `bun run db:migrate` menerapkan migrasi versioned; `bun run db:seed -- --profile dev` atau `bun run db:seed -- --profile qa` membuat atau memperbarui profil melalui Auth Admin API. Seed tidak menghapus data lain dan bukan perintah reset.

Migrasi mencakup profil, tabel master, kelas, peserta, dan penugasan. Fixture akademik tes dibuat dan dibersihkan oleh tes stack, atau dikosongkan ulang lewat endpoint uji `POST /admin/reset-state` tanpa membuang volume stack test.

## Menghapus data stack lokal

Stack test boleh dibuang setelah memastikan tidak ada data yang perlu dipertahankan. Perintah `stop --no-backup` menghapus volume database Supabase; `down -v` menghapus volume SeaweedFS. Jangan jalankan langkah ini pada stack kerja untuk reset rutin.

1. Hentikan aplikasi atau tes yang sedang memakai stack test.
2. Pastikan data test boleh dihapus. Backup dan restore belum dikonfigurasi atau diverifikasi.
3. Hentikan Supabase dan hapus volume database test:

   ```bash
   bunx supabase --workdir test/stack stop --no-backup
   ```

4. Hapus volume SeaweedFS test yang berisi objek:

   ```bash
   docker compose --env-file .env.test.local -p next-fkg-test --profile test down -v
   ```

5. Jalankan stack kembali, lalu buat ulang role, skema, dan profil QA:

   ```bash
   bun run services:test:start
   bun --env-file=.env.test.local run db:provision
   docker exec supabase_db_next-fkg-test psql -U supabase_admin -d postgres \
     -v ON_ERROR_STOP=1 \
     -c 'GRANT USAGE ON SCHEMA auth TO app_migrator' \
     -c 'GRANT REFERENCES ON TABLE auth.users TO app_migrator'
   bun --env-file=.env.test.local run db:migrate
   bun --env-file=.env.test.local run db:seed -- --profile qa
   ```

6. Verifikasi kesiapan dependensi stack uji melalui probe `GET /health` setelah reset:

   ```bash
   bun --env-file=.env.test.local run test:stack -- test/stack/health.test.ts
   # Atau terhadap server uji yang berjalan pada port 3100:
   curl -i http://127.0.0.1:3100/health
   ```

Penyediaan role melalui koneksi lokal `postgres` dapat memberi peringatan bahwa grant Auth belum
diterapkan. Terapkan kedua grant melalui administrator database lokal sebelum migrasi. Grant ini
hanya berlaku pada stack test yang terisolasi.

Langkah ini menghapus seluruh data PostgreSQL/Auth dan objek pada stack test. Perintah ini hanya untuk stack lokal test; jangan gunakan pada stack kerja atau target produksi.

## Pemilihan seed dan jalur API

Seed Administrator sintetis dev dan QA tersedia serta idempoten:

```bash
bun --env-file=.env.local run db:seed -- --profile dev
bun --env-file=.env.test.local run db:seed -- --profile qa
```

Seed hanya membuat atau memperbarui akun dan profil Administrator. Dataset akademik untuk tes disediakan sebagai fixture relasional dalam transaksi tes. Eksekusi reset stateful via `POST /admin/reset-state` membatasi akses tulis dengan gerbang permit kerja dan lock eksklusif, lalu menjalankan fase `quiescing`, `database`, `auth`, `storage`, `seeding`, dan `verification` yang dapat dilanjutkan ulang jika terjadi kegagalan sementara. Produksi tetap dilarang untuk reset.
