> **Arsip historis.** Gunakan [task breakdown aktif](../../task-breakdown/_index.md) untuk pekerjaan baru.

# Daftar Tugas Backend dan Frontend
**Sistem NEXT — Operasional Akademik Pascasarjana dan Spesialis FKG**

> Arsip rencana tugas. Lihat [pembagian sprint aktif](../../business/sprint-breakdown.md).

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
| [ ] **BE-15** | Penyimpanan dan konversi nilai per kelas | Sediakan kueri nilai berdasarkan kelas; simpan `metode_input` (angka/huruf) per mahasiswa; konversi angka sesuai BR-005 atau simpan huruf langsung tanpa nilai angka; validasi metode dan nilai; pertahankan baris yang tidak diubah. | AC-OP-003.01–AC-OP-003.07 | BE-09, BE-10 |
| [ ] **BE-16** | Pembuat Formulir Nilai Terisi | Hasilkan formulir rekap nilai terisi dalam format PDF dan XLSX (tanpa opsi kertas/kosong/gabungan); tampilkan nilai dan data kelas terbaru. | AC-OP-004.01–AC-OP-004.02 | BE-10, BE-15 |
| [ ] **BE-17** | Penyimpanan riwayat arsip digital (DHK & DHUN) | Simpan setiap unggahan sebagai record terpisah per kelas dan jenis dokumen; validasi PDF/JPG/JPEG/PNG dan batas 5 MB di server. | AC-AR-001.01–AC-AR-001.04, AC-AR-002.01–AC-AR-002.03 | BE-01, BE-09, BE-10 |
| [ ] **BE-18** | Status ringkasan per jenis dokumen | Hitung status Menunggu/Sudah Unggah dari record DHK dan DHUN yang masih tersimpan; sediakan riwayat per kelas terbaru lebih dulu. | AC-AR-003.01–AC-AR-003.05 | BE-17 |
| [ ] **BE-19** | Aksi arsip per record | Sediakan akses aman untuk pratinjau dan hapus satu record; unggah versi baru menambahkan record tanpa menimpa berkas terdahulu. | AC-AR-004.01–AC-AR-004.04 | BE-17, BE-18 |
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
| [ ] **FE-14** | Aksi ekspor Daftar Hadir Kuliah | Gunakan konteks kelas dari detail kelas tanpa filter; tampilkan pratinjau 16 pertemuan, lalu sejajarkan pilihan format PDF/Excel dengan tombol Print dan Unduh Dokumen pada header pratinjau. | AC-OP-001.01–AC-OP-001.04 | BE-13, FE-11, FE-12 |
| [ ] **FE-15** | Aksi ekspor Daftar Hadir Ujian dan Nilai (DHUN) | Gunakan kelas, mata kuliah, dan semester dari detail kelas tanpa filter; tampilkan pratinjau serta sejajarkan pilihan jenis ujian, format PDF/Excel, tombol Print, dan Unduh Dokumen pada header pratinjau. | AC-OP-002.01–AC-OP-002.04 | BE-14, FE-11 |
| [ ] **FE-16** | Tabel pencatatan nilai per kelas | Tampilkan pemilih metode angka/huruf dan input yang sesuai; konversi otomatis hanya untuk angka, validasi nilai huruf, pertahankan baris yang tidak diubah, tampilkan keadaan kosong dan status simpan, serta sediakan satu tombol Simpan nilai di kanan ringkasan di bawah tabel input. | AC-OP-003.01–AC-OP-003.07 | BE-15, FE-11 |
| [ ] **FE-17** | Ekspor Formulir Nilai dari Input Nilai | Tampilkan pratinjau langsung berdasarkan kelas yang sedang dibuka tanpa filter tambahan; sejajarkan pilihan format, tombol Print, dan Unduh Dokumen di atas pratinjau. | AC-OP-004.01–AC-OP-004.02 | BE-16, FE-16 |
| [ ] **FE-18** | Pengarsipan DHK | Sediakan unggah DHK pada tab Arsip detail kelas; tampilkan batas format/ukuran 5 MB dan tambahkan setiap unggahan ke riwayat. Menu Arsip global hanya menampilkan data. | AC-AR-001.01–AC-AR-001.04 | BE-17, FE-10 |
| [ ] **FE-19** | Pengarsipan DHUN | Sediakan unggah DHUN pada tab Arsip detail kelas; tampilkan batas format/ukuran 5 MB dan simpan tiap unggahan sebagai riwayat baru. Menu Arsip global hanya menampilkan data. | AC-AR-002.01–AC-AR-002.04 | BE-17, FE-10 |
| [ ] **FE-20** | Riwayat dan status arsip | Tampilkan status DHK/DHUN lintas kelas di menu Arsip hanya-lihat; tautan Lihat riwayat membuka arsip detail kelas yang diurutkan terbaru lebih dulu. | AC-AR-003.01–AC-AR-003.05 | BE-18, FE-18, FE-19 |
| [ ] **FE-21** | Aksi per record arsip | Sediakan pratinjau dan penghapusan satu record; unggah baru menambah baris riwayat tanpa menghapus versi lama. | AC-AR-004.01–AC-AR-004.04 | BE-19, FE-20 |
| [ ] **FE-22** | Dasbor dan ekspor rekap arsip | Sediakan penyaring semester/prodi, kelengkapan skala 2 dokumen (DHK & DHUN), serta ekspor laporan rekapitulasi. | AC-AR-005.01–AC-AR-005.05 | BE-20, FE-02, FE-20 |
| [ ] **FE-23** | Komponen keadaan dan umpan balik bersama | Terapkan tampilan keadaan memuat/kosong/gagal, pesan tindakan perbaikan, pemuatan ulang data terbaru, dan pesan keberhasilan hanya setelah penyimpanan berhasil. | AC-DASH-001.02–AC-DASH-001.03, AC-UMUM.02–AC-UMUM.03 | BE-21 |

## Urutan Pengerjaan yang Disarankan

1. **Fondasi dan data master:** BE-01 sampai BE-08; FE-01, FE-03 sampai FE-09.
2. **Kelas dan penugasan:** BE-09 sampai BE-12; FE-10 sampai FE-13.
3. **Operasional dan nilai:** BE-13 sampai BE-16; FE-14 sampai FE-17.
4. **Arsip dan laporan:** BE-17 sampai BE-20; FE-18 sampai FE-22.
5. **Perapian lintas fitur:** BE-21 dan FE-23.

