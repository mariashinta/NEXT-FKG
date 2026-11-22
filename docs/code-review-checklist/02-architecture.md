## 2. Arsitektur

- [ ] App menerjemahkan request/response, service memiliki aturan bisnis, repository memiliki akses data, dan impor antarmodul melalui entry point publik. Lihat [3.1](../coding-standard/03-structure-and-layering.md#31-kepemilikan-dan-arah-dependensi).
- [ ] Komponen klien hanya memakai data/tipe aman dan tidak menarik implementasi server atau kredensial. Lihat [3.1](../coding-standard/03-structure-and-layering.md#31-kepemilikan-dan-arah-dependensi).
- [ ] Berkas sumber/tes yang berubah maksimal 300 baris, mulai dipecah sekitar 250 baris, dan setiap hasil pecahan memiliki tanggung jawab kohesif. Lihat [4.1](../coding-standard/04-file-and-function-size.md#41-batas-berkas).
- [ ] **(alat)** Kompleksitas setiap fungsi maksimal 10 tanpa penonaktifan aturan. Lihat [4.2](../coding-standard/04-file-and-function-size.md#42-kompleksitas-fungsi).
- [ ] Dependensi/versi yang berubah dibutuhkan, memakai Bun dan lockfile, serta memiliki bukti verifikasi upgrade yang relevan. Lihat [7.1](../coding-standard/07-dependencies-and-tooling.md#71-versi-dan-dependensi).
