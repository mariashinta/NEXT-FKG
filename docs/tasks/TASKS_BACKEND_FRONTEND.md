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
| [ ] **BE-03** | Layanan tahun ajaran dan semester | Buat tabel dan operasi pengelolaan semester; dukung pengaktifan multi-semester aktif secara simultan (tidak dibatasi 1); cegah penghapusan semester yang masih memiliki kelas. | AC-MD-002.01–AC-MD-002.04 | BE-01 |
| [ ] **BE-04** | Layanan mata kuliah | Buat tabel dan operasi tambah, baca, ubah, hapus; validasi kode unik dan relasi prodi (kolom SKS ditiadakan); cegah penghapusan mata kuliah yang sudah dipakai kelas. | AC-MD-003.01–AC-MD-003.04 | BE-01, BE-02 |
| [ ] **BE-05** | Layanan data mahasiswa | Buat operasi tambah, baca, ubah, hapus; terapkan keunikan NIM dan cegah penghapusan mahasiswa yang tercatat sebagai peserta kelas. | AC-MD-004.01–AC-MD-004.04 | BE-01, BE-02 |
| [ ] **BE-06** | Impor massal mahasiswa | Sediakan templat, pembacaan XLSX/CSV, validasi kolom dan baris, deteksi NIM ganda di pangkalan data maupun berkas, penyimpanan parsial untuk baris valid, serta laporan nomor baris yang gagal. | AC-MD-005.01–AC-MD-005.05 | BE-05 |
| [ ] **BE-07** | Layanan data dosen | Buat operasi tambah, baca, ubah, hapus; simpan atribut ringkas NIP, nama, dan departemen (status kepegawaian & keahlian dihapus); terapkan keunikan NIP. | AC-MD-006.01–AC-MD-006.04 | BE-01 |
| [ ] **BE-08** | Impor massal dosen | Sediakan templat dan pembacaan XLSX/CSV dengan kolom `nip,nama,departemen`; validasi baris dan NIP duplikat; simpan baris valid dan laporkan kegagalan per baris. | AC-MD-007.01–AC-MD-007.04 | BE-07 |
| [ ] **BE-09** | Pembuatan dan penyimpanan kelas | Buat skema serta layanan pembuatan kelas dengan Tahun Angkatan yang menghubungkan mata kuliah, prodi, dan semester aktif; tolak data wajib yang tidak lengkap. | AC-KL-001.01–AC-KL-001.03 | BE-02, BE-03, BE-04 |
| [ ] **BE-10** | Pendaftaran peserta kelas | Buat operasi tambah dan hapus peserta; dukung filter berdasarkan prodi dan angkatan; cegah pasangan kelas-mahasiswa ganda; sediakan jumlah peserta terbaru. | AC-KL-002.01–AC-KL-002.04 | BE-05, BE-09 |
| [ ] **BE-11** | Penugasan dosen per kelas | Buat pengelolaan peran PJMK dan pengampu (penguji ditiadakan karena pengampu = penguji); batasi satu PJMK; dukung filter departemen untuk PJMK dan pengampu, serta hapus penugasan pengampu. | AC-KL-003.01–AC-KL-003.05 | BE-07, BE-09 |
| [ ] **BE-12** | Layanan daftar dan ringkasan kelas | Sediakan kueri daftar kelas dengan kode, mata kuliah, prodi, PJMK, jumlah peserta, serta penyaring semester dan prodi; tangani hasil kosong. | AC-KL-004.01–AC-KL-004.04 | BE-09, BE-10, BE-11 |
| [ ] **BE-13** | Pembuat Daftar Hadir Kuliah | Hasilkan PDF dan XLSX (tanpa pilihan ukuran kertas) yang memuat identitas kelas, peserta, 16 pertemuan, serta ruang tanda tangan; gunakan data terbaru. | AC-OP-001.01–AC-OP-001.04 | BE-09, BE-10, BE-11 |
| [ ] **BE-14** | Pembuat Daftar Hadir Ujian dan Nilai (DHUN) | Hasilkan dokumen PDF dan XLSX (tanpa pilihan ukuran kertas) yang memuat presensi ujian dan nilai mahasiswa; gunakan daftar peserta terbaru. | AC-OP-002.01–AC-OP-002.04 | BE-09, BE-10 |
| [ ] **BE-15** | Penyimpanan, filter, dan konversi nilai | Sediakan kueri daftar nilai berdasarkan kelas, semester, dan mata kuliah terkait; simpan nilai per mahasiswa dan kelas; validasi rentang 0–100; terapkan konversi huruf sesuai BR-005 pada seluruh nilai ambang; kembalikan nilai tersimpan secara konsisten. | AC-OP-003.01–AC-OP-003.06 | BE-09, BE-10 |
| [ ] **BE-16** | Pembuat Formulir Nilai Terisi | Hasilkan formulir rekap nilai terisi dalam format PDF dan XLSX (tanpa opsi kertas/kosong/gabungan); tampilkan nilai dan data kelas terbaru. | AC-OP-004.01–AC-OP-004.02 | BE-10, BE-15 |
| [ ] **BE-17** | Penyimpanan arsip digital (DHK & DHUN) | Siapkan penyimpanan berkas 2 jenis arsip: DHK dan DHUN; validasi jenis PDF/JPG/PNG dan batas 5 MB di server; kaitkan berkas ke kelas; kelola 2 status (Menunggu dan Sudah Unggah). | AC-AR-001.01–AC-AR-001.04, AC-AR-002.01–AC-AR-002.03 | BE-01, BE-09, BE-10 |
| [ ] **BE-18** | Status arsip per jenis dokumen | Simpan status 2 keadaan (Menunggu atau Sudah Unggah) secara terpisah untuk DHK dan DHUN pada tiap kelas. | AC-AR-003.01–AC-AR-003.02 | BE-17 |
| [ ] **BE-19** | Layanan Edit arsip digital | Sediakan akses aman ke berkas untuk pratinjau, fungsi unggah ulang berkas baru, dan fungsi hapus berkas (mengembalikan status ke Menunggu). | AC-AR-004.01–AC-AR-004.04 | BE-17, BE-18 |
| [ ] **BE-20** | Kueri dan ekspor rekap arsip | Sediakan kueri ringkasan dasbor; penyaringan semester/prodi untuk 2 jenis arsip (DHK & DHUN), statistik kelengkapan per kelas (skala 2), serta ekspor laporan. | AC-DASH-001.01–AC-DASH-001.02, AC-AR-005.01–AC-AR-005.05 | BE-12, BE-18, BE-19 |
| [ ] **BE-21** | Konsistensi data, kegagalan, dan waktu tanggap | Pastikan operasi gagal tidak mengubah data lama atau memberi hasil sukses palsu; dukung pembacaan data tersimpan terbaru; penuhi batas waktu CRUD dan ekspor pada PRD. | AC-DASH-001.03, AC-UMUM.02–AC-UMUM.04 | Seluruh layanan BE |

## Tugas Frontend (FE)

| ID | Tugas | Hasil kerja | Acuan AC | Ketergantungan |
|---|---|---|---|---|
| [ ] **FE-01** | Halaman masuk dan perlindungan halaman | Buat halaman masuk/keluar, tampilkan umpan balik kredensial, pulihkan sesi, dan arahkan pengguna yang belum masuk dari halaman internal. | AC-AUTH-001.01–AC-AUTH-001.04, AC-UMUM.01 | BE-01 |
| [ ] **FE-02** | Dasbor operasional | Tampilkan jumlah prodi, kelas semester aktif, mahasiswa aktif, dan ringkasan status arsip (DHK & DHUN); sediakan keadaan kosong serta tindakan muat ulang saat terjadi kegagalan. | AC-DASH-001.01–AC-DASH-001.03 | BE-12, BE-20 |
| [ ] **FE-03** | Antarmuka pengelolaan program studi | Buat daftar dan formulir tambah/ubah/hapus; tampilkan kesalahan kolom, kode ganda, serta alasan jika data masih digunakan. | AC-MD-001.01–AC-MD-001.04 | BE-02, FE-01 |
| [ ] **FE-04** | Antarmuka tahun ajaran dan semester | Buat daftar/formulir semester dan toggle status aktif; dukung multi-semester aktif secara simultan; tolak penghapusan periode yang masih memiliki kelas. | AC-MD-002.01–AC-MD-002.04 | BE-03, FE-01 |
| [ ] **FE-05** | Antarmuka mata kuliah | Buat daftar dan formulir tambah/ubah/hapus tanpa atribut SKS; tampilkan validasi kode unik dan prodi. | AC-MD-003.01–AC-MD-003.04 | BE-04, FE-03 |
| [ ] **FE-06** | Antarmuka data mahasiswa | Buat daftar/pencarian mahasiswa; sediakan aksi tombol khusus Ubah dan Hapus; validasi NIM ganda dan proteksi riwayat kelas. | AC-MD-004.01–AC-MD-004.04 | BE-05, FE-03 |
| [ ] **FE-07** | Alur impor massal mahasiswa | Sediakan unduh templat, pemilihan berkas, ringkasan hasil impor, serta laporan nomor baris dan alasan berkas/baris gagal. | AC-MD-005.01–AC-MD-005.05 | BE-06, FE-06 |
| [ ] **FE-08** | Antarmuka data dosen | Tampilkan data NIP, Nama, Departemen; batasi tombol aksi hanya Ubah dan Hapus; sediakan pop-up Ubah data (NIP, Nama, Departemen, Status Aktif/Tidak Aktif). | AC-MD-006.01–AC-MD-006.04 | BE-07, FE-01 |
| [ ] **FE-09** | Alur impor massal dosen | Sediakan unduh templat dosen (`nip,nama,departemen`), pemilihan berkas, ringkasan impor, serta laporan baris gagal. | AC-MD-007.01–AC-MD-007.04 | BE-08, FE-08 |
| [ ] **FE-10** | Formulir pembuatan kelas | Buat form Tambah Kelas dengan input Tahun Angkatan (bukan rombel bebas), pilihan mata kuliah, prodi, dan semester aktif; tampilkan validasi. | AC-KL-001.01–AC-KL-001.03 | BE-09, FE-04, FE-05 |
| [ ] **FE-11** | Pemilihan peserta kelas | Buat modal Tambah Peserta dengan filter Program Studi dan Tahun Angkatan; cegah peserta terpilih ganda; dukung penghapusan peserta. | AC-KL-002.01–AC-KL-002.04 | BE-10, FE-06, FE-10 |
| [ ] **FE-12** | Pengaturan dosen kelas | Tampilkan Dosen PJMK dan seluruh Dosen Pengampu; sediakan filter Departemen untuk Dosen PJMK serta pop-up Tambah Pengampu dengan filter Departemen; dukung penghapusan dosen pengampu (penguji ditiadakan). | AC-KL-003.01–AC-KL-003.05 | BE-11, FE-08, FE-10 |
| [ ] **FE-13** | Daftar dan penyaring kelas | Tampilkan kode kelas, mata kuliah, prodi, PJMK, jumlah peserta; sediakan penyaring semester/prodi dan keadaan kosong. | AC-KL-004.01–AC-KL-004.04 | BE-12, FE-10 |
| [ ] **FE-14** | Aksi ekspor Daftar Hadir Kuliah | Sediakan tombol ekspor dengan pilihan format PDF dan Excel (.xlsx) tanpa ukuran kertas; tampilkan 16 pertemuan standar admin. | AC-OP-001.01–AC-OP-001.04 | BE-13, FE-11, FE-12 |
| [ ] **FE-15** | Aksi ekspor Daftar Hadir Ujian dan Nilai (DHUN) | Sediakan filter kelas & angkatan dari Master Kelas (angkatan tercantum pada nama kelas), mata kuliah, semester, dan format PDF/Excel; tampilkan pratinjau serta satu tombol Unduh Dokumen tanpa ringkasan ekspor. | AC-OP-002.01–AC-OP-002.04 | BE-14, FE-11 |
| [ ] **FE-16** | Filter dan tabel pencatatan nilai | Sediakan filter Kelas & Angkatan dari Master Kelas (angkatan menyatu pada nama kelas), Semester, dan Mata Kuliah dari master terkait; tampilkan hanya mahasiswa yang sesuai, keadaan kosong, konversi huruf otomatis, validasi input, dan nilai tersimpan. | AC-OP-003.01–AC-OP-003.06 | BE-15, FE-11 |
| [ ] **FE-17** | Pilihan ekspor Formulir Nilai Terisi | Sediakan filter Kelas & Angkatan dari Master Kelas, Mata Kuliah, Semester, dan format PDF/Excel; sinkronkan pratinjau dan sediakan satu tombol Unduh Dokumen tanpa ukuran kertas, formulir kosong, atau dokumen gabungan. | AC-OP-004.01–AC-OP-004.02 | BE-16, FE-16 |
| [ ] **FE-18** | Pengarsipan DHK | Sediakan area unggah berkas DHK bertanda tangan basah; tampilkan batas jenis berkas dan ukuran 5 MB; perbarui status menjadi Sudah Unggah. | AC-AR-001.01–AC-AR-001.04 | BE-17, FE-10 |
| [ ] **FE-19** | Pengarsipan DHUN | Sediakan area unggah berkas DHUN; tampilkan batas berkas dan hasil unggahan; kelola status secara mandiri. | AC-AR-002.01–AC-AR-002.03 | BE-17, FE-10 |
| [ ] **FE-20** | Tampilan pelacakan status arsip | Tampilkan status arsip 2 jenis dokumen (DHK & DHUN) dengan 2 status utama (Sudah Unggah dan Menunggu) pada rincian kelas dan menu arsip digital. | AC-AR-003.01–AC-AR-003.02 | BE-18, FE-18, FE-19 |
| [ ] **FE-21** | Modal Edit arsip digital | Buat tombol aksi Edit pada tabel arsip dengan modal pop-up yang memuat: Preview Dokumen, Upload Ulang Dokumen, dan Delete Dokumen. | AC-AR-004.01–AC-AR-004.04 | BE-19, FE-20 |
| [ ] **FE-22** | Dasbor dan ekspor rekap arsip | Sediakan penyaring semester/prodi, kelengkapan skala 2 dokumen (DHK & DHUN), serta ekspor laporan rekapitulasi. | AC-AR-005.01–AC-AR-005.05 | BE-20, FE-02, FE-20 |
| [ ] **FE-23** | Komponen keadaan dan umpan balik bersama | Terapkan tampilan keadaan memuat/kosong/gagal, pesan tindakan perbaikan, pemuatan ulang data terbaru, dan pesan keberhasilan hanya setelah penyimpanan berhasil. | AC-DASH-001.02–AC-DASH-001.03, AC-UMUM.02–AC-UMUM.03 | BE-21 |

## Urutan Pengerjaan yang Disarankan

1. **Fondasi dan data master:** BE-01 sampai BE-08; FE-01, FE-03 sampai FE-09.
2. **Kelas dan penugasan:** BE-09 sampai BE-12; FE-10 sampai FE-13.
3. **Operasional dan nilai:** BE-13 sampai BE-16; FE-14 sampai FE-17.
4. **Arsip dan laporan:** BE-17 sampai BE-20; FE-18 sampai FE-22.
5. **Perapian lintas fitur:** BE-21 dan FE-23.

