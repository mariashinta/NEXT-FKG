# 07. Keamanan

## 7.1 Peta ancaman dan kontrol

| ID | Batas kepercayaan | Ancaman | Kontrol |
| --- | --- | --- | --- |
| SEC-01 | Browser → halaman, action, dan HTTP | Data akademik diakses melalui URL langsung atau sesi tidak sah | Verifikasi sesi dan role pada setiap entry point server internal. Propagasi konteks Administrator melalui antarmuka modul. |
| SEC-02 | Browser → mutasi | Permintaan lintas origin memanfaatkan cookie | Validasi same-origin untuk mutasi berbasis cookie. Pertahankan pemeriksaan origin Server Actions. Tolak Origin yang tidak sesuai pada Route Handler yang menulis. |
| SEC-03 | Browser → args dan data | Pemanggil mengubah ID, nilai, atau batas input | Validasi Zod di server, cek kepemilikan kelas dan sumber daya, serta gunakan constraint DB. |
| SEC-04 | Aplikasi → PostgreSQL | Akses di luar keputusan Administrator atau query tidak aman | Role runtime terbatas dan RLS. Gunakan parameter terikat serta konteks transaksi dari sesi yang diverifikasi. |
| SEC-05 | Aplikasi → Supabase Auth | Sesi palsu, penebakan kredensial, enumerasi akun | Verifikasi dengan Auth, pesan login umum, dan pembatasan percobaan di Auth yang diuji di stack lokal. |
| SEC-06 | Browser → impor dan unggah | Berkas palsu, input terlalu besar, konten tak aman | Batasi ukuran request dan berkas, periksa tipe dan struktur, batasi pemrosesan workbook, dan sanitasi nama. |
| SEC-07 | Aplikasi → SeaweedFS | Akses publik, penulisan lintas bucket, atau objek salah sasaran | Bucket privat, kunci objek dibuat server, akses S3 minimal, dan pemeriksaan entri berdasarkan kelas. |
| SEC-08 | Aplikasi → browser | Kebocoran file atau injeksi konten | CSP yang membatasi origin, header `nosniff`, MIME izin, konten ter-escape, dan `no-store` untuk data atau berkas privat. |
| SEC-09 | Operator lokal → health | Informasi infrastruktur tersebar | Listener loopback, status per dependensi tanpa alamat, token, atau detail kesalahan. |
| SEC-10 | Operator uji → reset | Reset dipanggil pada stack yang keliru atau saat operasi aktif | Rute di build uji, identitas stack terverifikasi, token terpisah, lock eksklusif dan kredensial reset khusus. |
| SEC-11 | Konfigurasi → runtime dan log | Rahasia atau data sensitif bocor | Rahasia server-only, env per stack, log terstruktur dengan kode dan ID permintaan. |
| SEC-12 | Aplikasi → ekspor XLSX dan CSV | Teks akademik ditafsirkan sebagai rumus | Untuk XLSX, tulis teks pengguna sebagai sel string. Untuk CSV, lindungi field teks yang dapat diawali formula sebelum escaping CSV. |

## 7.2 Akses basis data

Role `app_runtime` khusus memiliki izin minimum pada skema `academic` dan bukan pemilik tabel. Role runtime tidak memiliki `BYPASSRLS`. RLS pada tabel domain mengecek konteks Administrator yang disetel oleh server dalam transaksi. Parameter identitas berasal dari Auth yang terverifikasi. Server menyetel `app.user_id` secara lokal di transaksi; konteks dilepas pada commit atau rollback. Kebijakan profil hanya mengizinkan baca profil dengan ID yang sama. Fungsi `is_current_administrator()` yang dimiliki role migrasi memeriksa role profil tanpa bergantung pada kebijakan RLS profil, sehingga kebijakan tabel domain tidak memicu rekursi. Peran `app_migrator` memiliki kepemilikan DDL dan kredensial terpisah. Role `app_archive_reconciler`, dengan kredensial `ARCHIVE_RECONCILER_DATABASE_URL`, hanya memiliki akses ke tabel Arsip: baca/perbarui jurnal, baca/tambah/hapus riwayat, dan baca/tambah/perbarui waktu perubahan. RLS memberi role ini akses pada tabel Arsip tersebut tanpa membuka tabel profil atau data akademik lain. Role ini tidak digunakan untuk memenuhi permintaan browser.

Pembacaan profil untuk menetapkan konteks menggunakan lookup minimum berdasarkan identitas Auth terverifikasi. Kebijakan profil mengizinkan baca profil milik identitas transaksi. Kebijakan domain memeriksa profil Administrator untuk identitas yang sama, tanpa dependensi pada kebijakan domain saat membuka profil. Tes integrasi menguji query tanpa konteks, konteks non-Administrator, dan operasi Administrator. Skema privat tidak diekspos via Supabase Data API.

## 7.3 HTTP, berkas, dan kredensial

- Gunakan host loopback yang konsisten. UI dan handler berbagi origin. Terapkan CSP pada HTML dengan izin sumber yang dibutuhkan UI dan pratinjau PDF/gambar pada origin aplikasi.
- Cookie sesi memakai `HttpOnly`, `SameSite=Lax`, dan `Secure` pada HTTPS. Stack HTTP loopback memakai pengecualian `Secure` lokal. Lihat [Autentikasi dan Otorisasi](09-authentication-and-authorization.md).
- Batasi upload/impor sebelum parsing penuh. Tanggapi file dengan Content-Type hasil validasi. Nama dari pengguna dipakai hanya sebagai metadata tampilan yang disanitasi.
- Data halaman admin, file, dan token sesi bersifat privat. Log memuat kode hasil, ID permintaan, durasi, dan dependensi yang gagal. Kata sandi, token, path privat, nilai, dan isi dokumen tidak dicatat.
- Kredensial reset, seed, dan migrasi dibatasi pada proses yang memerlukan hak tersebut. Request reset hanya mencapai stack uji lokal, dengan token verifikasi yang terpisah dari sesi Administrator dan verifikasi lingkungan sebelum mutasi.

Lihat [kontrak Arsip](12-archive-storage.md) dan [konfigurasi](11-environment-configuration.md). Dasar kontrol adalah AC-AUTH-001.02–04, AC-AR-001.02, AC-AR-002.02, AC-UMUM.01, dan persyaratan keamanan PRD.
