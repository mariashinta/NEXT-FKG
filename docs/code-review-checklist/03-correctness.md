## 3. Kebenaran perilaku

- [ ] **(alat untuk strict)** Tipe tetap strict, tanpa `any` atau non-null assertion baru, dan nilai kosong ditangani secara eksplisit. Lihat [1.1](../coding-standard/01-language-and-types.md#11-tipe-ketat-dan-nilai-kosong).
- [ ] **(alat untuk komentar dan cast berantai)** Cast terbatas benar-benar membutuhkan batas pustaka dan memiliki invariant terverifikasi; `SAFETY:` tidak menutupi input mentah. Lihat [1.2](../coding-standard/01-language-and-types.md#12-cast-yang-dapat-dibuktikan).
- [ ] Tipe input tervalidasi berasal dari skema; hasil fungsi publik dinyatakan lewat anotasi/kontrak dan union mencegah keadaan hasil yang ambigu. Lihat [1.3](../coding-standard/01-language-and-types.md#13-sumber-tipe-dan-kontrak-ekspor).
- [ ] Kegagalan bisnis dan integrasi diteruskan secara terstruktur tanpa fallback sukses palsu; UI membedakan gagal, kosong, dan memuat. Lihat [5.1](../coding-standard/05-error-handling.md#51-hasil-domain-dan-kegagalan-integrasi) dan [5.2](../coding-standard/05-error-handling.md#52-pemetaan-kontrak-dan-umpan-balik).
- [ ] Mutasi atomik, validasi relasi yang dapat berubah, audit wajib, dan timestamp memakai transaksi yang sama; refresh dilakukan setelah commit. Lihat [6.1](../coding-standard/06-concurrency-and-transactions.md#61-atomisitas-dan-urutan-efek).
- [ ] Transisi mengikuti guard/status pemilik; operasi Arsip menangani requestId, jurnal, hasil ambigu, dan konkurensi tanpa menahan transaksi selama I/O objek. Lihat [6.2](../coding-standard/06-concurrency-and-transactions.md#62-transisi-status-dan-io-objek).
- [ ] Query memilih data yang dipakai serta mempertahankan filter, total, paginasi, dan urutan stabil sesuai kontrak. Lihat [3.3](../coding-standard/03-structure-and-layering.md#33-akses-data-sesuai-kebutuhan).
- [ ] Layout yang berubah tetap dapat digunakan dengan konten panjang, kosong, atau jumlah elemen berbeda. Lihat [11.2](../coding-standard/11-formatting.md#112-layout-yang-tahan-variasi-konten).
