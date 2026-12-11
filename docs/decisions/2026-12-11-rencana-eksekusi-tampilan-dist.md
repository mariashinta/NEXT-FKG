# Rencana eksekusi penyelarasan tampilan NEXT FKG

Dokumen ini merinci tahap pertama [Sprint 6](../task-breakdown/sprint-6.md). Board Sprint 6 juga memuat tahap kedua untuk penyelarasan halaman modul dan verifikasi lintas layar.

## Tujuan dan batas pekerjaan

Selaraskan navigasi bersama, Login, dan Dashboard dengan prototipe proyek. Gunakan [Dashboard mockup](../../dist/index.html), [Login mockup](../../dist/screens/login.html), dan [stylesheet mockup](../../dist/assets/styles.css) sebagai acuan layout, tipografi, warna, dan breakpoint. Ikuti [log keputusan](2026-12-11-penyelarasan-tampilan-dist.md) dan [spesifikasi pemilih kelas](../design/UI_UX_SPECIFICATION.md#dashboard).

Kerjakan empat card di bawah sesuai urutan. Perubahan layout bersama berlaku pada semua halaman admin. Penyelarasan isi halaman Data Master, Kelas, dan Arsip serta fitur Pengaturan dan notifikasi ditunda. Pertahankan prototipe statis, URL produksi, autentikasi, dan kontrak API yang sudah dipakai. Untuk pengambilan data baru, gunakan pembacaan server melalui layanan proyek. Tahap ini tidak memerlukan migrasi database.

Sebelum mengedit, periksa status Git dan pertahankan pekerjaan pengguna yang sudah ada. Baca `AGENTS.md` dan panduan layout, Server and Client Components, CSS, serta font di `node_modules/next/dist/docs/01-app/01-getting-started/`.

## Card 1 — Navigasi dan gaya bersama

- Gunakan token CSS dari stylesheet mockup dalam Tailwind/CSS aplikasi. Gunakan DM Sans untuk isi dan Manrope untuk judul melalui `next/font`. Terapkan gaya bersama pada navigasi, Login, dan Dashboard agar halaman lain tidak ikut berubah tanpa peninjauan.
- Ubah layout admin menjadi sidebar dan topbar. Tampilkan sidebar tetap di atas 760 px, sesuaikan lebarnya pada 1080 px sesuai CSS mockup, dan gunakan drawer dari kiri pada 760 px ke bawah. Gunakan kembali mekanisme dialog, penutupan, dan pemulihan fokus dari navigasi saat ini.
- Kelompokkan Dashboard (`/dashboard`), Manajemen Kelas (`/kelas`), dan Arsip (`/arsip/verifikasi`) di Workspace. Tampilkan Program Studi, Tahun Ajaran & Semester, Mata Kuliah, Mahasiswa, dan Dosen di Data Master dengan rute App Router masing-masing. Sorot grup rute aktif, termasuk pada detail kelas dan layar impor. Pertahankan aksi keluar di area profil. Tampilkan semester aktif dari data produksi bila tersedia dan hilangkan indikator bila semester aktif kosong.
- Selesai ketika tautan dan status aktif cocok dengan rute produksi, aksi keluar mengarahkan ke Login, dan drawer bisa dibuka melalui keyboard serta ditutup dengan Escape dengan fokus kembali ke tombol pembuka. Verifikasi pada halaman admin selain Dashboard agar perubahan lebar konten tidak membuat halaman meluber.

## Card 2 — Login

- Bangun panel identitas biru tua dan area form sesuai mockup, dengan dua kolom di atas 760 px dan form satu kolom pada 760 px ke bawah. Gunakan markup dan gaya aplikasi serta pertahankan field, label yang dapat diakses, aksi login, validasi, pesan kesalahan, dan status pengiriman yang sudah ada.
- Verifikasi login sukses, kredensial salah, dan form POST tanpa JavaScript. Bandingkan susunan, tipografi, dan kepadatan dengan mockup pada ketiga ukuran pengujian.

## Card 3 — Dashboard dan tabel kelas aktif

- Susun empat kartu metrik seperti di mockup, lalu ruang untuk card Akses Cepat Kelas, diikuti tabel kelas aktif dan card kelengkapan arsip. Pada layar sempit, tumpuk tabel dan card arsip sesuai breakpoint mockup. Bungkus tabel agar scroll horizontal terjadi di dalam card.
- Gunakan data ringkasan Dashboard untuk jumlah prodi, kelas aktif, mahasiswa aktif, dan persentase kelas dengan DHK dan DHUN lengkap. Tampilkan diagram donat dan legenda dengan angka yang juga terbaca sebagai teks. Pertahankan perbedaan antara nilai nol dan cakupan tanpa kelas. Sediakan tombol muat ulang yang menggunakan pembacaan server.
- Ambil maksimal tiga kelas dari semester aktif menggunakan layanan kelas dan urutan bawaan daftar kelas. Jika beberapa semester aktif, ambil kandidat dari tiap semester, gabungkan dengan urutan yang sama dan ID kelas sebagai pemutus seri, lalu batasi hasil keseluruhan menjadi tiga. Tampilkan nama kelas dan angkatan, mata kuliah, prodi, PJMK, jumlah peserta aktif, serta status arsip. Jumlah peserta berasal dari data roster. Status arsip berdasarkan ringkasan DHK/DHUN yang dicocokkan lewat ID kelas. Gunakan pembacaan ringkasan arsip per cakupan semester agar pemuatan tabel tidak memanggil riwayat satu per satu. Tautkan kelas ke detailnya, **Lihat semua** ke `/kelas`, dan **Buka rekap** ke `/arsip/verifikasi`.
- Tampilkan waktu pembaruan dari waktu pembacaan server yang berhasil. Bila sumber tabel atau status arsip gagal, tampilkan kegagalan pada bagian yang terdampak dan pertahankan data lain yang berhasil dimuat. Bedakan kegagalan status arsip dari status menunggu unggahan.
- Verifikasi data berisi, kelas tanpa PJMK, semester aktif kosong, beberapa semester aktif, status arsip lengkap dan belum lengkap, serta pemulihan setelah muat ulang.

## Card 4 — Akses Cepat Kelas

- Buat satu card berisi empat tombol. Semuanya membuka dialog yang sama dengan tujuan sesuai tombol. Pilih semester aktif saat dialog dibuka. Jika lebih dari satu, gunakan semester aktif terbaru. Jika tidak ada, tampilkan **Pilih semester**. Tetap sediakan semester lain dalam dropdown.
- Tampilkan prodi dari kelas pada semester terpilih dan mata kuliah dari pilihan semester serta prodi. Cari kelas berdasarkan nama atau tahun angkatan. Saat filter berubah, kosongkan pilihan kelas dan filter turunan yang tidak lagi valid. Aktifkan **Buka tab** setelah pengguna memilih hasil yang masih cocok dengan filter terkini.
- Gunakan layanan pembacaan kelas dan daftar semester produksi melalui server. `listClasses` saat ini mendukung filter semester/prodi dan pagination. Bila pilihan mata kuliah atau pencarian tidak dapat dilayani dengan kontrak pembacaan yang ada, tambahkan pembacaan internal terfilter untuk pemilih. Terapkan filter dan pencarian pada seluruh cakupan sebelum membatasi hasil, sehingga kelas di luar halaman pertama tetap bisa ditemukan. Periksa akses admin pada setiap pembacaan yang dipicu klien dan abaikan respons lama setelah filter berganti.
- Gunakan ID kelas terpilih untuk navigasi di tab browser yang sama. Tujuan **DHK** adalah `/kelas/[kelasId]/dhk`, **DHUN** adalah `/kelas/[kelasId]/dhu`, **Input Nilai** adalah `/kelas/[kelasId]/nilai`, dan **Riwayat Arsip Kelas** adalah `/kelas/[kelasId]/arsip`.
- Verifikasi perubahan filter, kelas di luar halaman pertama, hasil kosong, kegagalan pemuatan, pemilihan via keyboard, pembatalan, dan keempat tujuan dengan ID kelas yang tepat.

## Verifikasi akhir dan handoff

- Bandingkan screenshot Login dan Dashboard dengan `dist` pada lebar 1440, 900, dan 390 px. Periksa sidebar/drawer, susunan masing-masing card, font, warna, jarak, dan overflow. Catat selisih visual yang sengaja dipilih untuk keterbacaan, kontras, atau fokus.
- Jalankan `bun run typecheck`, `bun run lint`, `bun run format:check`, dan `bun run test`. Jalankan skenario Playwright yang relevan dengan Login, Dashboard, dan tab kelas di stack uji sesuai [panduan pengujian](../guides/TESTING_STRATEGY.md). Perbarui pengujian yang bergantung pada label atau susunan lama dan tambahkan cakupan untuk perilaku baru yang belum teruji.
- Laporkan hasil per card, lokasi screenshot, perintah pengujian beserta hasilnya, dan pemeriksaan yang terhambat bila ada. Sertakan keputusan implementasi yang berbeda dari rencana beserta alasannya.
