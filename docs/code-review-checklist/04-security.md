## 4. Keamanan

- [ ] SEC-01: Setiap entry point internal memverifikasi sesi/profil Administrator dan memakai actor turunan server. Lihat [9.1](../coding-standard/09-security-and-secrets.md#91-sec-01-sesi-dan-akses-server).
- [ ] SEC-02: Mutasi berbasis cookie memeriksa same-origin dan perlindungan origin Server Actions tetap aktif. Lihat [9.2](../coding-standard/09-security-and-secrets.md#92-sec-02-origin-mutasi).
- [ ] SEC-03: Input divalidasi Zod di server, relasi target terhadap kelas diperiksa, dan constraint DB menegakkan aturan. Lihat [9.3](../coding-standard/09-security-and-secrets.md#93-sec-03-input-dan-target-operasi).
- [ ] SEC-04: Role runtime minimum, RLS, parameter query, dan konteks transaksi terverifikasi membatasi akses; bukti berasal dari integrasi DB yang relevan. Lihat [9.4](../coding-standard/09-security-and-secrets.md#94-sec-04-akses-postgresql).
- [ ] SEC-05: Auth memverifikasi kredensial/sesi, pesan login tetap umum, cookie sesuai lingkungan, dan pembatasan percobaan diuji. Lihat [9.5](../coding-standard/09-security-and-secrets.md#95-sec-05-autentikasi-dan-cookie).
- [ ] SEC-06: Batas request/berkas/workbook, tipe/signature/struktur, serta sanitasi nama diperiksa sebelum pemrosesan penuh atau penyimpanan. Lihat [9.6](../coding-standard/09-security-and-secrets.md#96-sec-06-impor-dan-unggah).
- [ ] SEC-07: Bucket privat, key buatan server, izin S3 minimum, dan pemeriksaan kelas membatasi akses objek. Lihat [9.7](../coding-standard/09-security-and-secrets.md#97-sec-07-objek-privat).
- [ ] SEC-08: Konten ter-escape, CSP sesuai kebutuhan, MIME izin, nosniff, no-store, dan nama respons aman melindungi data privat. Lihat [9.8](../coding-standard/09-security-and-secrets.md#98-sec-08-respons-dan-konten-privat).
- [ ] SEC-09: Health hanya terjangkau lewat loopback dan respons hanya memuat status dependensi tanpa detail internal. Lihat [9.9](../coding-standard/09-security-and-secrets.md#99-sec-09-health-lokal).
- [ ] SEC-10: Reset absen pada build biasa/produksi dan memverifikasi token, loopback, identitas stack, kredensial khusus, serta lock sebelum mutasi. Lihat [9.10](../coding-standard/09-security-and-secrets.md#910-sec-10-reset-stack-uji).
- [ ] SEC-11: Konfigurasi aplikasi tervalidasi dan server-only, rahasia per stack tidak masuk Git/browser, serta log tidak berisi data sensitif. Lihat [9.11](../coding-standard/09-security-and-secrets.md#911-sec-11-konfigurasi-dan-log).
- [ ] SEC-12: XLSX menulis input pengguna sebagai string dan CSV melindungi formula sebelum escaping, dengan bukti isi berkas. Lihat [9.12](../coding-standard/09-security-and-secrets.md#912-sec-12-formula-spreadsheet).
