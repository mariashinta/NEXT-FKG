# Tim dan Alur Kerja

| Owner | Komposisi | Tanggung jawab |
| --- | --- | --- |
| DEV1 | Satu engineer full-stack | Fondasi teknis, basis data, backend, frontend, wiring, dan verifikasi. |

## Urutan Pengerjaan

- Ikuti cakupan Sprint 1–5 dan sesuaikan durasi tiap sprint dengan estimasi kerja DEV1. Kerjakan fondasi aplikasi dan stack lokal di awal Sprint 1.
- Ambil satu kartu pada satu waktu. Kode `TL`, `DB`, `BE`, dan `FE` menunjukkan jenis pekerjaan. Ikuti prasyarat dalam deskripsi kartu saat berpindah antara tabel Backend dan Frontend.
- Untuk antarmuka yang dibagi antara backend dan frontend, mulai dari kontrak di spesifikasi API. Gunakan fixture sesuai DTO saat memeriksa tampilan secara mandiri. Pada kartu wiring, sambungkan halaman, Server Action, dan handler ke layanan yang berjalan, petakan error dan keadaan kosong, lalu jalankan skenario Playwright yang tercantum.
- Buktikan kontrak produsen data pada sprint pemiliknya. Saat skenario juga membutuhkan konsumen dari sprint berikutnya, jalankan pemeriksaan browser lengkap pada kartu wiring konsumen. Gunakan rujukan kartu lintas sprint di tabel.
- Tandai operasi `OK` pada indeks API setelah kontrak terimplementasi dan verifikasi lulus. Catat perubahan kontrak pada spesifikasi yang dirujuk. [Status operasi API](../api-specs/_index.md#1-status-operasi)

## Definition of Done

- Perubahan bekerja melalui titik masuk yang tercantum di kartu. Aturan akses, validasi, dan penyimpanan mengikuti kontrak. Data yang sudah tersimpan dapat dibaca kembali setelah perubahan.
- Untuk perubahan perilaku, mulai dengan tes yang gagal karena perilaku belum tersedia. Buat tes lulus, lalu rapikan implementasi sambil menjaga hasil tes. [Strategi pengujian](../guides/TESTING_STRATEGY.md#testing-philosophy)
- Bukti verifikasi ada untuk skenario pada kartu. Gunakan Vitest untuk aturan domain, integrasi dengan stack uji untuk transaksi atau layanan, Testing Library untuk interaksi UI, dan Playwright untuk wiring terhadap aplikasi serta layanan yang berjalan. Gunakan data uji sintetis. [Stack verifikasi](../technical-specs/04-tech-stack.md#43-verifikasi)
- Kartu wiring menguji hasil utama dan jalur gagal, kosong, atau penolakan akses yang tercantum. Bukti menunjukkan perubahan data, tampilan, atau isi berkas sesuai AC.
- Jalankan pemeriksaan tipe, lint, format, tes terkait, dan build aplikasi sesuai cakupan perubahan. Catat hasil dan kondisi pengujian. Kartu dengan bukti lintas sprint mencatat bagian AC yang sudah diverifikasi dan kartu yang menuntaskan sisanya. [Bukti verifikasi](../technical-specs/08-non-functional-requirements.md#84-bukti-verifikasi)
