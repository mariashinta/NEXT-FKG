# Daftar Tugas Backend dan Frontend
**Sistem NEXT — Operasional Akademik Pascasarjana dan Spesialis FKG**

Sumber kebutuhan: [Kriteria Penerimaan](../requirements/ACCEPTANCE_CRITERIA.md). Cerita pengguna: [USER_STORIES.md](../requirements/USER_STORIES.md). Rincian per nomor AC untuk GitHub Project: [Rincian Tugas AC](TASKS_AC_BREAKDOWN.md). Setiap tugas mencantumkan ID kriteria yang menjadi acuan penyelesaian.

## Cara Membaca Daftar

- **BE** adalah tugas sisi server dan pangkalan data.
- **FE** adalah tugas antarmuka pengguna.
- Rentang ID, misalnya AC-MD-001.01–AC-MD-001.04, mencakup seluruh nomor dalam rentang tersebut.
- Tugas yang bergantung pada pekerjaan lain sebaiknya dimulai setelah pekerjaan yang disebutkan selesai.
- Satu pekerjaan dinyatakan selesai saat hasilnya memenuhi semua kriteria penerimaan yang tercantum.

## Tugas Backend (BE)

| ID | Tugas | Hasil kerja | Acuan AC | Ketergantungan |
|---|---|---|---|---|
| [ ] **BE-01** | Autentikasi dan pembatasan akses Administrator | Siapkan autentikasi Supabase, pengelolaan sesi masuk/keluar, perlindungan fungsi server, dan kebijakan RLS agar hanya Administrator terautentikasi yang dapat mengakses data operasional. | AC-AUTH-001.01–AC-AUTH-001.04, AC-UMUM.01 | — |
| [ ] **BE-02** | Layanan data program studi | Buat tabel dan operasi tambah, baca, ubah, hapus; validasi jenjang dan kapasitas; cegah kode ganda dan penghapusan data yang masih dipakai. | AC-MD-001.01–AC-MD-001.04 | BE-01 |
| [ ] **BE-03** | Layanan tahun ajaran dan semester | Buat tabel dan operasi pengelolaan semester; pastikan pengaktifan semester dilakukan secara atomik sehingga hanya satu semester aktif; cegah penghapusan semester yang masih memiliki kelas. | AC-MD-002.01–AC-MD-002.04 | BE-01 |
| [ ] **BE-04** | Layanan mata kuliah | Buat tabel dan operasi tambah, baca, ubah, hapus; validasi kode unik, SKS, dan relasi prodi; cegah penghapusan mata kuliah yang sudah dipakai kelas. | AC-MD-003.01–AC-MD-003.04 | BE-01, BE-02 |
| [ ] **BE-05** | Layanan data mahasiswa | Buat operasi tambah, baca, ubah, hapus; terapkan keunikan NIM dan cegah penghapusan mahasiswa yang tercatat sebagai peserta kelas. | AC-MD-004.01–AC-MD-004.04 | BE-01, BE-02 |
| [ ] **BE-06** | Impor massal mahasiswa | Sediakan templat, pembacaan XLSX/CSV, validasi kolom dan baris, deteksi NIM ganda di pangkalan data maupun berkas, penyimpanan parsial untuk baris valid, serta laporan nomor baris yang gagal. | AC-MD-005.01–AC-MD-005.05 | BE-05 |
| [ ] **BE-07** | Layanan data dosen | Buat operasi tambah, baca, ubah, hapus; terapkan keunikan NIDN/NIP dan cegah penghapusan dosen yang masih ditugaskan. | AC-MD-006.01–AC-MD-006.04 | BE-01 |
| [ ] **BE-08** | Impor massal dosen | Sediakan templat dan pembacaan XLSX/CSV; validasi kolom, data, NIDN/NIP duplikat; simpan baris valid dan laporkan kegagalan per baris. | AC-MD-007.01–AC-MD-007.04 | BE-07 |
| [ ] **BE-09** | Pembuatan dan penyimpanan kelas | Buat skema serta layanan pembuatan kelas yang menghubungkan mata kuliah, prodi, dan semester aktif; tolak data wajib yang tidak lengkap. | AC-KL-001.01–AC-KL-001.03 | BE-02, BE-03, BE-04 |
| [ ] **BE-10** | Pendaftaran peserta kelas | Buat operasi tambah dan hapus peserta; cegah pasangan kelas-mahasiswa ganda; sediakan jumlah dan daftar peserta terbaru bagi dokumen keluaran. | AC-KL-002.01–AC-KL-002.04 | BE-05, BE-09 |
| [ ] **BE-11** | Penugasan dosen per kelas | Buat pengelolaan peran PJMK, pengampu, dan penguji; batasi satu PJMK per kelas; cegah penugasan dosen-peran ganda; sediakan data penugasan terbaru. | AC-KL-003.01–AC-KL-003.05 | BE-07, BE-09 |
| [ ] **BE-12** | Layanan daftar dan ringkasan kelas | Sediakan kueri daftar kelas dengan kode, mata kuliah, prodi, PJMK, jumlah peserta, serta penyaring semester dan prodi; tangani hasil kosong. | AC-KL-004.01–AC-KL-004.04 | BE-09, BE-10, BE-11 |
| [ ] **BE-13** | Pembuat Daftar Hadir Kuliah | Hasilkan PDF dan/atau XLSX ukuran A4/F4 yang memuat identitas kelas, peserta, pertemuan 1–16, serta ruang tanda tangan; gunakan data terbaru dan tangani kelas kosong. | AC-OP-001.01–AC-OP-001.04 | BE-09, BE-10, BE-11 |
| [ ] **BE-14** | Pembuat Daftar Hadir Ujian | Hasilkan dokumen ukuran A4/F4 dengan identitas kelas, peserta, kolom presensi ujian, dan ruang tanda tangan; gunakan daftar peserta terbaru dan tangani kelas kosong. | AC-OP-002.01–AC-OP-002.04 | BE-09, BE-10 |
| [ ] **BE-15** | Penyimpanan dan konversi nilai | Simpan nilai per mahasiswa dan kelas; validasi rentang 0–100; terapkan konversi huruf sesuai BR-005 pada seluruh nilai ambang; kembalikan nilai tersimpan secara konsisten. | AC-OP-003.01–AC-OP-003.05 | BE-09, BE-10 |
| [ ] **BE-16** | Pembuat Formulir Nilai | Hasilkan formulir kosong atau terisi dalam ukuran A4/F4; dukung penggabungan dengan Daftar Hadir Ujian dari kelas yang sama; tampilkan nilai dan data kelas terbaru. | AC-OP-004.01–AC-OP-004.04 | BE-10, BE-14, BE-15 |
| [ ] **BE-17** | Penyimpanan arsip dan validasi unggahan | Siapkan penyimpanan berkas DHK, DHU, dan Nilai; validasi jenis PDF/JPG/JPEG/PNG dan batas 5 MB di sisi server; kaitkan berkas ke kelas dan jenis arsip; unggahan pengganti mengembalikan status ke Diunggah. | AC-AR-001.01–AC-AR-001.04, AC-AR-002.01–AC-AR-002.04 | BE-01, BE-09, BE-10 |
| [ ] **BE-18** | Status arsip per jenis dokumen | Simpan status Menunggu, Diunggah, Terverifikasi, atau Ditolak secara terpisah untuk DHK, DHU, dan Nilai pada tiap kelas. | AC-AR-003.01–AC-AR-003.04 | BE-17 |
| [ ] **BE-19** | Alur pemeriksaan arsip | Sediakan akses aman ke berkas untuk pratinjau; simpan keputusan terima/tolak, waktu pemeriksaan, dan alasan penolakan; cegah keputusan kedua pada berkas yang sama. | AC-AR-004.01–AC-AR-004.06 | BE-17, BE-18 |
| [ ] **BE-20** | Kueri dan ekspor rekap arsip | Sediakan kueri jumlah program studi, kelas semester aktif, dan mahasiswa aktif untuk dasbor utama; sediakan juga penyaringan semester/prodi, rincian status per kelas dan jenis dokumen, statistik status terbaru, serta ekspor yang mencantumkan alasan penolakan. | AC-DASH-001.01–AC-DASH-001.02, AC-AR-005.01–AC-AR-005.05 | BE-12, BE-18, BE-19 |
| [ ] **BE-21** | Konsistensi data, kegagalan, dan waktu tanggap | Pastikan operasi gagal tidak mengubah data lama atau memberi hasil sukses palsu; dukung pembacaan data tersimpan terbaru; penuhi batas waktu CRUD dan ekspor pada PRD. | AC-DASH-001.03, AC-UMUM.02–AC-UMUM.04 | Seluruh layanan BE |

## Tugas Frontend (FE)

| ID | Tugas | Hasil kerja | Acuan AC | Ketergantungan |
|---|---|---|---|---|
| [ ] **FE-01** | Halaman masuk dan perlindungan halaman | Buat halaman masuk/keluar, tampilkan umpan balik kredensial, pulihkan sesi, dan arahkan pengguna yang belum masuk dari halaman internal. | AC-AUTH-001.01–AC-AUTH-001.04, AC-UMUM.01 | BE-01 |
| [ ] **FE-02** | Dasbor operasional | Tampilkan jumlah prodi, kelas semester aktif, mahasiswa aktif, dan ringkasan status arsip; sediakan keadaan kosong serta tindakan muat ulang saat terjadi kegagalan. | AC-DASH-001.01–AC-DASH-001.03 | BE-12, BE-20 |
| [ ] **FE-03** | Antarmuka pengelolaan program studi | Buat daftar dan formulir tambah/ubah/hapus; tampilkan kesalahan kolom, kode ganda, serta alasan jika data masih digunakan. | AC-MD-001.01–AC-MD-001.04 | BE-02, FE-01 |
| [ ] **FE-04** | Antarmuka tahun ajaran dan semester | Buat daftar/formulir semester dan tindakan aktifkan; tampilkan semester aktif tunggal serta penolakan penghapusan periode yang masih digunakan. | AC-MD-002.01–AC-MD-002.04 | BE-03, FE-01 |
| [ ] **FE-05** | Antarmuka mata kuliah | Buat daftar dan formulir tambah/ubah/hapus; tampilkan validasi kode, SKS, prodi, serta alasan penghapusan ditolak. | AC-MD-003.01–AC-MD-003.04 | BE-04, FE-03 |
| [ ] **FE-06** | Antarmuka data mahasiswa | Buat daftar/pencarian dan formulir tambah/ubah/hapus; tampilkan status mahasiswa, kesalahan NIM ganda, dan perlindungan riwayat kelas. | AC-MD-004.01–AC-MD-004.04 | BE-05, FE-03 |
| [ ] **FE-07** | Alur impor massal mahasiswa | Sediakan unduh templat, pemilihan berkas, ringkasan hasil impor, serta laporan nomor baris dan alasan berkas/baris gagal. | AC-MD-005.01–AC-MD-005.05 | BE-06, FE-06 |
| [ ] **FE-08** | Antarmuka data dosen | Buat daftar dan formulir tambah/ubah/hapus; tampilkan gelar, status kepegawaian, keahlian, validasi NIDN/NIP, dan alasan penghapusan ditolak. | AC-MD-006.01–AC-MD-006.04 | BE-07, FE-01 |
| [ ] **FE-09** | Alur impor massal dosen | Sediakan unduh templat, pemilihan berkas, ringkasan impor, serta laporan baris gagal dan penyebabnya. | AC-MD-007.01–AC-MD-007.04 | BE-08, FE-08 |
| [ ] **FE-10** | Formulir pembuatan kelas | Buat pemilihan mata kuliah, prodi, dan semester aktif; tampilkan data wajib, kesalahan validasi, serta tautan ke rincian kelas setelah berhasil dibuat. | AC-KL-001.01–AC-KL-001.03 | BE-09, FE-04, FE-05 |
| [ ] **FE-11** | Pemilihan peserta kelas | Buat pencarian dan pemilihan banyak mahasiswa, cegah peserta terpilih ganda, dukung penghapusan peserta, dan perbarui jumlah peserta pada layar. | AC-KL-002.01–AC-KL-002.04 | BE-10, FE-06, FE-10 |
| [ ] **FE-12** | Pengaturan peran dosen kelas | Buat pengaturan PJMK, pengampu, dan penguji; batasi satu PJMK; tampilkan penugasan terkini dan cegah pasangan dosen-peran ganda. | AC-KL-003.01–AC-KL-003.05 | BE-11, FE-08, FE-10 |
| [ ] **FE-13** | Daftar dan penyaring kelas | Tampilkan kode kelas, mata kuliah, prodi, PJMK, jumlah peserta; sediakan penyaring semester/prodi dan keadaan kosong. | AC-KL-004.01–AC-KL-004.04 | BE-12, FE-10 |
| [ ] **FE-14** | Aksi ekspor Daftar Hadir Kuliah | Tambahkan aksi ekspor dan unduh; tampilkan status proses, kegagalan, serta pemberitahuan jika kelas belum memiliki peserta. | AC-OP-001.01–AC-OP-001.04 | BE-13, FE-11, FE-12 |
| [ ] **FE-15** | Aksi ekspor Daftar Hadir Ujian | Tambahkan aksi ekspor dan unduh; tampilkan hasil siap cetak dan pemberitahuan jika kelas belum memiliki peserta. | AC-OP-002.01–AC-OP-002.04 | BE-14, FE-11 |
| [ ] **FE-16** | Tabel pencatatan nilai | Buat masukan nilai per mahasiswa, tampilkan nilai huruf saat nilai angka dimasukkan, tandai nilai tidak sah, dan muat kembali nilai tersimpan. | AC-OP-003.01–AC-OP-003.05 | BE-15, FE-11 |
| [ ] **FE-17** | Pilihan ekspor Formulir Nilai | Sediakan pilihan formulir kosong/terisi dan gabungan dengan Daftar Hadir Ujian; sediakan unduh dokumen ukuran cetak yang sesuai. | AC-OP-004.01–AC-OP-004.04 | BE-16, FE-15, FE-16 |
| [ ] **FE-18** | Unggah arsip Daftar Hadir Kuliah | Buat pemilih/area unggah, tampilkan batas jenis dan ukuran 5 MB, kemajuan/hasil unggah, serta status pemeriksaan ulang untuk berkas pengganti. | AC-AR-001.01–AC-AR-001.04 | BE-17, FE-10 |
| [ ] **FE-19** | Unggah arsip Daftar Hadir Ujian dan Nilai | Sediakan unggah terpisah per jenis dokumen; tampilkan batas berkas, hasil tiap unggahan, dan pemeriksaan ulang untuk berkas pengganti. | AC-AR-002.01–AC-AR-002.04 | BE-17, FE-10 |
| [ ] **FE-20** | Tampilan pelacakan status arsip | Tampilkan status Menunggu/Diunggah/Terverifikasi/Ditolak secara terpisah untuk DHK, DHU, dan Nilai pada rincian kelas. | AC-AR-003.01–AC-AR-003.04 | BE-18, FE-18, FE-19 |
| [ ] **FE-21** | Antrean dan pratinjau pemeriksaan arsip | Buat daftar berkas yang menunggu pemeriksaan, tampilan pratinjau, tindakan Verifikasi/Tolak, kolom alasan wajib, dan pesan jika pratinjau gagal. | AC-AR-004.01–AC-AR-004.06 | BE-19, FE-20 |
| [ ] **FE-22** | Dasbor dan ekspor rekap arsip | Sediakan penyaring semester/prodi, jumlah/proporsi status, rincian kelas dan jenis dokumen, catatan penolakan, serta ekspor dan keadaan tanpa data. | AC-AR-005.01–AC-AR-005.05 | BE-20, FE-02, FE-20 |
| [ ] **FE-23** | Komponen keadaan dan umpan balik bersama | Terapkan tampilan keadaan memuat/kosong/gagal, pesan tindakan perbaikan, pemuatan ulang data terbaru, dan pesan keberhasilan hanya setelah penyimpanan berhasil. | AC-DASH-001.02–AC-DASH-001.03, AC-UMUM.02–AC-UMUM.03 | BE-21 |

## Urutan Pengerjaan yang Disarankan

1. **Fondasi dan data master:** BE-01 sampai BE-08; FE-01, FE-03 sampai FE-09.
2. **Kelas dan penugasan:** BE-09 sampai BE-12; FE-10 sampai FE-13.
3. **Operasional dan nilai:** BE-13 sampai BE-16; FE-14 sampai FE-17.
4. **Arsip dan laporan:** BE-17 sampai BE-20; FE-18 sampai FE-22.
5. **Perapian lintas fitur:** BE-21 dan FE-23.

