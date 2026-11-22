# 09. Autentikasi dan Otorisasi

## 9.1 Identitas dan provisioning

Supabase Auth lokal memverifikasi email dan kata sandi. Pembuatan akun dilakukan melalui seed atau provisioning lokal yang berwenang. Akses aplikasi mensyaratkan profil `admin` dengan ID yang sama dengan pengguna Auth. Registrasi publik dinonaktifkan pada stack. Seed QA membuat akun sintetis dalam stack uji. Rujukan US-AUTH-001 dan AC-UMUM.01.

## 9.2 Siklus sesi

1. Administrator mengirim form masuk ke server. Server memvalidasi input dan memanggil Supabase Auth melalui port Identitas & Akses.
2. Setelah Auth sukses, server mengecek profil admin dan merespons dengan cookie sesi. Login yang ditolak menampilkan pesan umum. Login sukses membuka dasbor.
3. Setiap entry point internal memakai klien `@supabase/ssr` berbasis cookie sisi server. Verifikasi pengguna ke Auth dan baca profil. Pada entry point yang mendukung perubahan cookie, propagasikan refresh sesi. Proxy Next.js boleh membantu refresh dan redirect awal. Verifikasi akses tetap berlangsung di batas operasi.
4. Jika sesi habis dan refresh gagal, hapus sesi lokal lalu arahkan halaman internal ke login. Handler HTTP mengembalikan `401`. Akun sah tanpa profil Administrator menerima `403`.
5. Keluar mengakhiri sesi melalui Auth dan menghapus cookie aplikasi. Navigasi selanjutnya membutuhkan login kembali.

Gunakan pengaturan masa sesi dan rotasi dari Supabase Auth yang dikunci dalam konfigurasi stack. Simpan cookie pada origin aplikasi dengan atribut [SEC-05 dan SEC-08](07-security.md#71-peta-ancaman-dan-kontrol). Data privat memakai pembacaan request-scoped. Rujukan AC-AUTH-001.01–04.

## 9.3 Matriks akses

| Permukaan | Administrator aktif | Tanpa sesi atau tanpa profil Administrator | Operator stack uji |
| --- | --- | --- | --- |
| Masuk | Tersedia | Tersedia | Tersedia |
| Data Master, Kelas, Nilai dan Dokumen Operasional | Akses | Ditolak | Melalui akun Administrator |
| Arsip global, riwayat, pratinjau, dan mutasi dari detail kelas | Akses | Ditolak | Melalui akun Administrator |
| Dasbor dan Keluar | Akses | Halaman internal meminta login | Melalui akun Administrator |
| `GET /health` dari loopback | Akses | Akses | Akses |
| `POST /admin/reset-state` pada build uji | Melalui token reset | Melalui token reset | Melalui token reset |

Downgrade atau penghapusan profil efektif pada operasi internal berikutnya karena profil diperiksa kembali. Kredensial reset adalah izin operasi lokal tersendiri. Rujukan [Definisi Modul](05-module-definitions.md#59-operasi-sistem) dan [Keamanan](07-security.md).
