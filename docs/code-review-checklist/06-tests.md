## 6. Pengujian

- [ ] Perubahan perilaku memiliki bukti TDD; setiap tes baru terbukti gagal saat perilaku dirusak dan lulus setelah implementasi dipulihkan. Perbaikan bug memperbaiki tes pemilik atau menambah regresi yang gagal pada kode lama. Lihat [8.1](../coding-standard/08-tests.md#81-perilaku-dan-bukti-kegagalan).
- [ ] Tes memakai AAA, fixture deterministik, batas perilaku yang tepat, dan tidak memerlukan export/flag produksi khusus tes. Lihat [8.2](../coding-standard/08-tests.md#82-batas-tes-dan-isolasi).
- [ ] **(alat untuk module mocking)** Mock hanya di batas eksternal; unit/modul proyek tidak dimock dan tes memori tidak diklaim sebagai integrasi layanan. Lihat [8.2](../coding-standard/08-tests.md#82-batas-tes-dan-isolasi).
- [ ] Tidak ada tes yang berubah cocok dengan pola tes yang ditolak, kecuali pengecualian kontrak tunggal yang dibuktikan pada PR. Lihat [8.3](../coding-standard/08-tests.md#83-pola-tes-yang-ditolak).
- [ ] AC yang diklaim selesai memiliki tes bernama ID AC dan bukti relevan; wiring mencakup alur realistis serta jalur gagal/kosong/akses yang diminta. Klaim coverage didukung pengukuran bila dicantumkan. Lihat [8.4](../coding-standard/08-tests.md#84-cakupan-kartu-dan-pengujian-browser).
- [ ] **(alat untuk konfigurasi runner)** E2E lokal memakai runner ringan, tidak meninggalkan proses miliknya, dan diff tidak menyisakan only/skip atau tes belum selesai. Lihat [8.4](../coding-standard/08-tests.md#84-cakupan-kartu-dan-pengujian-browser).
