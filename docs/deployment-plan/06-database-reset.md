# 06. Reset database dan data lokal

## Lingkungan dan izin reset

| Lingkungan | Reset database | Seed | Keadaan saat ini |
| --- | --- | --- | --- |
| Lokal development | Belum tersedia untuk skema aplikasi | Tidak ada runner seed dev | PostgreSQL/Auth dan bucket kerja lokal tersedia |
| Test atau QA | Belum tersedia untuk skema aplikasi | Tidak ada runner seed QA | Stack terisolasi tersedia; tes menghapus objek fixture-nya sendiri |
| SIT atau UAT | Tidak tersedia | Tidak ada | Stack tidak dikonfigurasi |
| Produksi | **Dilarang** | Tidak ada | Belum ada deployment produksi |

Rancangan reset API hanya ada di spesifikasi. Aplikasi dan route `POST /admin/reset-state` belum tersedia. Tidak ada role operator, token reset, marker stack, atau database kontrol reset pada runtime saat ini.

## Definisi keadaan awal

Keadaan awal database seharusnya berarti skema pada migrasi terbaru dan dataset dev atau QA yang dipilih. PostgreSQL lokal tersedia, tetapi repo belum memiliki migrasi aplikasi versioned, runner, atau dataset seed dev dan QA yang dapat dijalankan melalui command stabil. Reset skema aplikasi ke keadaan awal belum dapat dilakukan.

## Menghapus data stack lokal

Stack test boleh dibuang setelah memastikan tidak ada data yang perlu dipertahankan. Perintah `stop --no-backup` menghapus volume database Supabase; `down -v` menghapus volume SeaweedFS. Jangan jalankan perintah tersebut pada stack kerja untuk reset rutin.

1. Hentikan aplikasi atau tes yang sedang memakai stack test.
2. Pastikan data test boleh dihapus. Tidak ada prosedur backup/restore terverifikasi di repo.
3. Hentikan Supabase dan hapus volume database test:

   ```bash
   bunx supabase --workdir test/stack stop --no-backup
   ```

4. Hapus volume SeaweedFS test yang berisi objek:

   ```bash
   docker compose --env-file .env.test.local -p next-fkg-test --profile test down -v
   ```

5. Jalankan stack kembali; provisioning akan membuat bucket privat kosong:

   ```bash
   bun run services:test:start
   ```

Langkah ini menghapus seluruh data PostgreSQL/Auth dan objek pada stack test; itu bukan migrasi atau seed skema aplikasi. Migrasi Drizzle dan dataset reset terkelola belum tersedia. Jangan gunakan pada stack kerja atau target produksi.

## Pemilihan seed dan jalur API

Seed `dev` dan `qa` yang deterministik, idempoten, serta terpisah belum tersedia sebagai runner. File SQL awal yang dikomit belum membuktikan bahwa dataset lengkap idempoten. Tidak ada command seed yang dapat dicantumkan.

Reset API tidak tersedia, jadi tidak ada pemanggilan `curl` yang berlaku. Reset skema aplikasi belum tersedia karena runner migrasi dan prosedur backup belum ada. Produksi tetap dilarang untuk reset.
