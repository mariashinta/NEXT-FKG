# Kriteria Penerimaan
**Sistem Manajemen Operasional Akademik Pascasarjana & Spesialis Kedokteran Gigi (NEXT)**

Dokumen pendamping [PRD](PRD.md) dan [Cerita Pengguna](USER_STORIES.md). Setiap kriteria memakai ID cerita yang sama dengan dokumen cerita pengguna.

---

Setiap kriteria menyatakan kondisi, tindakan, dan hasil yang diharapkan. Pengecekan dilakukan di sisi server dan pangkalan data selain ditampilkan pada antarmuka.

## US-AUTH-001: Akses Administrator

#### AC-AUTH-001.01: Masuk dengan kredensial yang benar
- **DIBERIKAN** kredensial Administrator valid<br>**DAN** Administrator berada di halaman masuk
- **KETIKA** Administrator mengirim formulir masuk
- **MAKA** sistem mengautentikasi Administrator<br>**DAN** sistem membuka dasbor

#### AC-AUTH-001.02: Menolak kredensial yang salah
- **DIBERIKAN** kredensial Administrator tidak valid
- **KETIKA** Administrator mencoba masuk
- **MAKA** sistem menolak akses<br>**DAN** pesan kesalahan tidak membocorkan apakah alamat surel atau kata sandi yang salah

#### AC-AUTH-001.03: Melindungi halaman internal
- **DIBERIKAN** pengguna belum terautentikasi atau sesi telah berakhir
- **KETIKA** pengguna membuka alamat halaman internal
- **MAKA** sistem meminta pengguna untuk masuk<br>**DAN** sistem tidak menampilkan data internal

#### AC-AUTH-001.04: Mengakhiri sesi Administrator
- **DIBERIKAN** Administrator telah keluar dari sistem
- **KETIKA** Administrator membuka kembali halaman internal
- **MAKA** sistem meminta autentikasi ulang

## US-DASH-001: Ringkasan Operasional

#### AC-DASH-001.01: Menampilkan ringkasan saat data tersedia
- **DIBERIKAN** Administrator membuka dasbor dan data tersedia
- **KETIKA** dasbor selesai dimuat
- **MAKA** sistem menampilkan jumlah program studi, kelas pada semester aktif, mahasiswa aktif, serta ringkasan status arsip

#### AC-DASH-001.02: Menampilkan keadaan tanpa data
- **DIBERIKAN** belum ada semester aktif atau data untuk suatu ringkasan
- **KETIKA** dasbor dimuat
- **MAKA** sistem menampilkan keadaan kosong atau nilai nol dengan jelas<br>**DAN** halaman tidak mengalami kesalahan

#### AC-DASH-001.03: Menangani kegagalan pemuatan
- **DIBERIKAN** permintaan data dasbor gagal
- **KETIKA** Administrator membuka dasbor
- **MAKA** sistem menampilkan pesan kegagalan<br>**DAN** menyediakan tindakan untuk mencoba kembali

## US-MD-001: Program Studi

#### AC-MD-001.01: Membuat program studi
- **DIBERIKAN** Administrator mengisi kode, nama, jenjang PPDGS/S2/S3, dan kapasitas yang valid
- **KETIKA** Administrator menyimpan data
- **MAKA** sistem menyimpan program studi<br>**DAN** program studi muncul pada daftar

#### AC-MD-001.02: Memperbarui program studi
- **DIBERIKAN** program studi telah tersimpan
- **KETIKA** Administrator mengubah data dan menyimpannya
- **MAKA** daftar dan rincian menampilkan data terbaru

#### AC-MD-001.03: Menolak data wajib yang tidak valid
- **DIBERIKAN** kolom wajib kosong atau nilai jenjang/kapasitas tidak valid
- **KETIKA** Administrator menyimpan data
- **MAKA** sistem menolak penyimpanan<br>**DAN** menunjukkan data yang harus diperbaiki

#### AC-MD-001.04: Mencegah penghapusan program studi yang digunakan
- **DIBERIKAN** program studi masih terhubung dengan data akademik
- **KETIKA** Administrator mencoba menghapusnya
- **MAKA** sistem menolak penghapusan<br>**DAN** data yang terkait tetap tersimpan

## US-MD-002: Tahun Ajaran dan Semester

#### AC-MD-002.01: Membuat semester
- **DIBERIKAN** Administrator mengisi tahun ajaran dan tipe semester Ganjil/Genap yang valid
- **KETIKA** Administrator menyimpan data
- **MAKA** semester tersimpan dengan status yang dipilih

#### AC-MD-002.02: Mengaktifkan semester
- **DIBERIKAN** Administrator memilih satu semester untuk diaktifkan
- **KETIKA** Administrator mengaktifkannya
- **MAKA** semester tersebut menjadi aktif<br>**DAN** semester tersedia untuk pembuatan kelas

#### AC-MD-002.03: Menonaktifkan semester sebelumnya
- **DIBERIKAN** satu semester sudah aktif
- **KETIKA** Administrator mengaktifkan semester lain
- **MAKA** semester baru menjadi aktif<br>**DAN** semester aktif sebelumnya menjadi nonaktif<br>**DAN** hanya ada satu semester aktif

#### AC-MD-002.04: Mencegah penghapusan semester yang memiliki kelas
- **DIBERIKAN** semester masih memiliki kelas
- **KETIKA** Administrator mencoba menghapus semester
- **MAKA** sistem menolak penghapusan<br>**DAN** kelas tetap tersimpan

## US-MD-003: Mata Kuliah

#### AC-MD-003.01: Membuat mata kuliah
- **DIBERIKAN** Administrator mengisi kode unik, nama, SKS, dan program studi yang valid
- **KETIKA** Administrator menyimpan data
- **MAKA** mata kuliah muncul pada daftar<br>**DAN** mata kuliah tersedia saat pembuatan kelas

#### AC-MD-003.02: Menolak kode atau relasi yang tidak valid
- **DIBERIKAN** kode mata kuliah sudah digunakan atau nilai SKS/program studi tidak valid
- **KETIKA** Administrator menyimpan data
- **MAKA** sistem menolak penyimpanan<br>**DAN** menunjukkan penyebabnya

#### AC-MD-003.03: Memperbarui mata kuliah
- **DIBERIKAN** mata kuliah telah tersimpan
- **KETIKA** Administrator mengubah dan menyimpan datanya
- **MAKA** daftar dan rincian menampilkan data terbaru

#### AC-MD-003.04: Mencegah penghapusan mata kuliah yang digunakan
- **DIBERIKAN** mata kuliah sudah digunakan oleh kelas
- **KETIKA** Administrator mencoba menghapusnya
- **MAKA** sistem menolak penghapusan<br>**DAN** kelas terkait tetap tersimpan

## US-MD-004: Data Mahasiswa Manual

#### AC-MD-004.01: Menambahkan mahasiswa
- **DIBERIKAN** Administrator mengisi NIM, nama, angkatan, program studi, dan status yang valid
- **KETIKA** Administrator menyimpan data
- **MAKA** mahasiswa tersimpan<br>**DAN** mahasiswa tersedia pada daftar dan pencarian

#### AC-MD-004.02: Mencegah NIM ganda
- **DIBERIKAN** NIM sudah digunakan mahasiswa lain
- **KETIKA** Administrator menambah atau mengubah data mahasiswa
- **MAKA** sistem menolak penyimpanan<br>**DAN** menjelaskan bahwa NIM harus unik

#### AC-MD-004.03: Memperbarui data mahasiswa
- **DIBERIKAN** data mahasiswa telah tersimpan
- **KETIKA** Administrator mengubah dan menyimpan datanya
- **MAKA** rincian mahasiswa menampilkan nilai terbaru

#### AC-MD-004.04: Mencegah penghapusan mahasiswa yang tercatat pada kelas
- **DIBERIKAN** mahasiswa sudah terdaftar pada kelas
- **KETIKA** Administrator mencoba menghapus data mahasiswa
- **MAKA** sistem menolak penghapusan<br>**DAN** riwayat kelas tetap utuh

## US-MD-005: Impor Massal Mahasiswa

#### AC-MD-005.01: Mengunduh templat mahasiswa
- **DIBERIKAN** Administrator berada di halaman data mahasiswa
- **KETIKA** Administrator meminta templat impor
- **MAKA** sistem menyediakan berkas templat dengan kolom yang diperlukan

#### AC-MD-005.02: Mengimpor baris mahasiswa yang valid
- **DIBERIKAN** berkas lembar kerja atau CSV dapat dibaca dan berisi baris valid
- **KETIKA** Administrator mengunggah berkas
- **MAKA** sistem menyimpan baris valid<br>**DAN** menampilkan jumlah baris berhasil dan gagal

#### AC-MD-005.03: Melewati NIM duplikat
- **DIBERIKAN** berkas memuat NIM yang sudah ada atau berulang di dalam berkas
- **KETIKA** sistem memproses impor
- **MAKA** sistem tidak memasukkan baris duplikat<br>**DAN** laporan mencantumkan nomor baris serta alasannya

#### AC-MD-005.04: Menolak berkas impor yang tidak valid
- **DIBERIKAN** berkas berformat tidak didukung, rusak, atau kehilangan kolom wajib
- **KETIKA** Administrator mengunggah berkas
- **MAKA** sistem menolak impor<br>**DAN** menjelaskan masalah yang perlu diperbaiki

#### AC-MD-005.05: Menyimpan baris valid dari impor campuran
- **DIBERIKAN** berkas memuat baris valid dan tidak valid
- **KETIKA** impor selesai diproses
- **MAKA** hanya baris valid yang disimpan<br>**DAN** laporan baris gagal dapat ditinjau

## US-MD-006: Data Dosen Manual

#### AC-MD-006.01: Menambahkan dosen
- **DIBERIKAN** Administrator mengisi NIDN/NIP, nama, gelar, status kepegawaian, dan keahlian
- **KETIKA** Administrator menyimpan data
- **MAKA** dosen tersimpan<br>**DAN** tersedia pada daftar serta pilihan penugasan

#### AC-MD-006.02: Mencegah NIDN/NIP ganda
- **DIBERIKAN** NIDN/NIP sudah digunakan dosen lain
- **KETIKA** Administrator menambah atau mengubah data dosen
- **MAKA** sistem menolak penyimpanan<br>**DAN** menjelaskan bahwa identitas harus unik

#### AC-MD-006.03: Memperbarui data dosen
- **DIBERIKAN** data dosen telah tersimpan
- **KETIKA** Administrator mengubah dan menyimpan datanya
- **MAKA** rincian dosen menampilkan nilai terbaru

#### AC-MD-006.04: Mencegah penghapusan dosen yang ditugaskan
- **DIBERIKAN** dosen sudah ditugaskan pada kelas
- **KETIKA** Administrator mencoba menghapus data dosen
- **MAKA** sistem menolak penghapusan<br>**DAN** riwayat penugasan tetap utuh

## US-MD-007: Impor Massal Dosen

#### AC-MD-007.01: Mengunduh templat dosen
- **DIBERIKAN** Administrator meminta templat impor dosen
- **KETIKA** sistem menyiapkan templat
- **MAKA** berkas memuat kolom data dosen termasuk gelar dan status kepegawaian

#### AC-MD-007.02: Mengimpor data dosen yang valid
- **DIBERIKAN** berkas lembar kerja atau CSV berisi baris dosen valid
- **KETIKA** Administrator mengunggah berkas
- **MAKA** sistem menyimpan baris valid<br>**DAN** menampilkan ringkasan hasil impor

#### AC-MD-007.03: Melewati NIDN/NIP duplikat
- **DIBERIKAN** NIDN/NIP sudah ada di pangkalan data atau berulang di dalam berkas
- **KETIKA** sistem memproses impor
- **MAKA** sistem melewati baris duplikat<br>**DAN** laporan mencantumkan nomor baris serta alasannya

#### AC-MD-007.04: Menolak berkas dosen yang tidak valid
- **DIBERIKAN** format tidak didukung, berkas rusak, atau kolom wajib hilang
- **KETIKA** Administrator mengunggah berkas
- **MAKA** sistem menolak impor<br>**DAN** menampilkan pesan yang jelas

## US-KL-001: Pembuatan Kelas

#### AC-KL-001.01: Membuat kelas pada semester aktif
- **DIBERIKAN** semester aktif, program studi, dan mata kuliah terkait tersedia
- **KETIKA** Administrator mengisi data wajib dan menyimpan kelas
- **MAKA** kelas tersimpan dengan mata kuliah, program studi, dan semester yang dipilih

#### AC-KL-001.02: Menolak kelas tanpa data wajib
- **DIBERIKAN** belum ada semester aktif atau data wajib kelas belum lengkap
- **KETIKA** Administrator menyimpan kelas
- **MAKA** sistem tidak membuat kelas<br>**DAN** menjelaskan data yang perlu dilengkapi

#### AC-KL-001.03: Menampilkan kelas yang baru dibuat
- **DIBERIKAN** kelas berhasil disimpan
- **KETIKA** Administrator membuka daftar kelas
- **MAKA** kelas muncul pada daftar<br>**DAN** dapat dibuka ke halaman rincian

## US-KL-002: Pendaftaran Peserta Kelas

#### AC-KL-002.01: Mendaftarkan beberapa mahasiswa
- **DIBERIKAN** Administrator membuka rincian kelas dan daftar mahasiswa tersedia
- **KETIKA** Administrator mencari, memilih beberapa mahasiswa, lalu menyimpan
- **MAKA** mahasiswa terpilih tercatat sebagai peserta kelas

#### AC-KL-002.02: Mencegah peserta ganda
- **DIBERIKAN** mahasiswa sudah terdaftar pada kelas
- **KETIKA** Administrator memilih mahasiswa yang sama lagi
- **MAKA** sistem mencegah pendaftaran ganda

#### AC-KL-002.03: Menghapus peserta dari kelas
- **DIBERIKAN** mahasiswa tercatat sebagai peserta kelas
- **KETIKA** Administrator menghapus peserta dan menyimpan perubahan
- **MAKA** mahasiswa tidak lagi tercantum<br>**DAN** jumlah peserta diperbarui

#### AC-KL-002.04: Menggunakan daftar peserta terbaru
- **DIBERIKAN** daftar peserta kelas berubah dan perubahan tersimpan
- **KETIKA** Administrator melihat rincian atau mengekspor dokumen
- **MAKA** jumlah dan daftar peserta mencerminkan data terbaru

## US-KL-003: Penugasan Dosen

#### AC-KL-003.01: Menetapkan satu PJMK
- **DIBERIKAN** Administrator memilih satu dosen sebagai PJMK
- **KETIKA** penugasan disimpan
- **MAKA** dosen tampil sebagai PJMK pada rincian dan ringkasan kelas

#### AC-KL-003.02: Menetapkan beberapa pengampu atau penguji
- **DIBERIKAN** Administrator memilih beberapa dosen untuk peran pengampu atau penguji
- **KETIKA** penugasan disimpan
- **MAKA** semua dosen tampil pada peran masing-masing

#### AC-KL-003.03: Mencegah PJMK ganda
- **DIBERIKAN** lebih dari satu dosen dipilih sebagai PJMK kelas yang sama
- **KETIKA** Administrator menyimpan penugasan
- **MAKA** sistem menolak perubahan<br>**DAN** menjelaskan batas maksimal satu PJMK

#### AC-KL-003.04: Mencegah penugasan dosen ganda
- **DIBERIKAN** dosen dengan peran yang sama sudah tercatat pada kelas
- **KETIKA** Administrator menambahkannya kembali
- **MAKA** sistem mencegah penugasan ganda

#### AC-KL-003.05: Memperbarui dokumen setelah penugasan berubah
- **DIBERIKAN** penugasan dosen pada kelas telah diubah dan disimpan
- **KETIKA** Administrator melihat ringkasan atau mengekspor dokumen
- **MAKA** sistem menggunakan penugasan terbaru

## US-KL-004: Dasbor Kelas

#### AC-KL-004.01: Menampilkan ringkasan kelas
- **DIBERIKAN** data kelas tersedia
- **KETIKA** Administrator membuka dasbor kelas
- **MAKA** tabel menampilkan kode kelas, mata kuliah, program studi, PJMK, dan jumlah mahasiswa

#### AC-KL-004.02: Menyaring daftar kelas
- **DIBERIKAN** terdapat kelas dari beberapa semester atau program studi
- **KETIKA** Administrator memilih penyaring semester atau program studi
- **MAKA** hanya kelas yang sesuai dengan penyaring ditampilkan

#### AC-KL-004.03: Menampilkan nilai kosong dengan jelas
- **DIBERIKAN** kelas belum memiliki PJMK atau peserta
- **KETIKA** kelas ditampilkan pada daftar
- **MAKA** kondisi tersebut terlihat jelas<br>**DAN** jumlah mahasiswa menunjukkan nol bila belum ada peserta

#### AC-KL-004.04: Menampilkan hasil tanpa kelas
- **DIBERIKAN** tidak ada kelas yang sesuai dengan penyaring
- **KETIKA** daftar diperbarui
- **MAKA** sistem menampilkan keadaan kosong tanpa kesalahan

## US-OP-001: Ekspor Daftar Hadir Kuliah

#### AC-OP-001.01: Mengekspor daftar hadir kuliah
- **DIBERIKAN** kelas memiliki peserta
- **KETIKA** Administrator memilih ekspor Daftar Hadir Kuliah
- **MAKA** sistem menghasilkan berkas PDF dan/atau lembar kerja<br>**DAN** berkas siap dicetak dalam ukuran A4 atau F4

#### AC-OP-001.02: Memuat pertemuan dan ruang tanda tangan
- **DIBERIKAN** berkas Daftar Hadir Kuliah berhasil dibuat
- **KETIKA** Administrator membuka dan memeriksa berkas
- **MAKA** berkas memuat identitas kelas, daftar peserta, pertemuan 1 sampai 16, serta ruang tanda tangan mahasiswa dan dosen pengampu

#### AC-OP-001.03: Memperbarui hasil ekspor
- **DIBERIKAN** data kelas atau peserta berubah dan tersimpan
- **KETIKA** Administrator mengekspor ulang daftar hadir
- **MAKA** berkas menggunakan data terbaru

#### AC-OP-001.04: Menangani kelas tanpa peserta
- **DIBERIKAN** kelas belum memiliki peserta
- **KETIKA** Administrator meminta ekspor daftar hadir
- **MAKA** sistem memberi tahu bahwa daftar peserta kosong<br>**DAN** tidak menghasilkan dokumen presensi yang menyesatkan

## US-OP-002: Ekspor Daftar Hadir Ujian

#### AC-OP-002.01: Mengekspor daftar hadir ujian
- **DIBERIKAN** kelas memiliki peserta
- **KETIKA** Administrator memilih ekspor Daftar Hadir Ujian
- **MAKA** sistem menghasilkan dokumen siap cetak ukuran A4 atau F4

#### AC-OP-002.02: Memuat kolom presensi dan tanda tangan
- **DIBERIKAN** berkas Daftar Hadir Ujian berhasil dibuat
- **KETIKA** Administrator membuka dan memeriksa berkas
- **MAKA** berkas memuat identitas kelas, daftar mahasiswa, kolom presensi ujian, dan ruang tanda tangan yang diperlukan

#### AC-OP-002.03: Memperbarui daftar peserta pada hasil ekspor
- **DIBERIKAN** daftar peserta berubah dan perubahan tersimpan
- **KETIKA** Administrator mengekspor ulang Daftar Hadir Ujian
- **MAKA** dokumen mengikuti daftar peserta terbaru

#### AC-OP-002.04: Menangani kelas tanpa peserta
- **DIBERIKAN** kelas belum memiliki peserta
- **KETIKA** Administrator meminta ekspor Daftar Hadir Ujian
- **MAKA** sistem memberi tahu bahwa daftar peserta kosong

## US-OP-003: Pencatatan dan Konversi Nilai

#### AC-OP-003.01: Mengonversi nilai dalam rentang
- **DIBERIKAN** nilai angka berada di antara 0 dan 100
- **KETIKA** nilai dimasukkan
- **MAKA** sistem menampilkan nilai huruf sesuai BR-005<br>**DAN** menyimpan nilai setelah Administrator mengonfirmasi

#### AC-OP-003.02: Mengonversi nilai pada ambang batas
- **DIBERIKAN** nilai angka tepat 85, 75, 65, 55, 45, atau 35
- **KETIKA** sistem melakukan konversi
- **MAKA** nilai huruf berturut-turut adalah A, B+, B, C+, C, dan D

#### AC-OP-003.03: Mengonversi nilai tertinggi dan terendah
- **DIBERIKAN** nilai angka adalah 100 atau 0
- **KETIKA** sistem melakukan konversi
- **MAKA** nilai 100 menjadi A<br>**DAN** nilai 0 menjadi E

#### AC-OP-003.04: Menolak nilai di luar rentang
- **DIBERIKAN** nilai kurang dari 0, lebih dari 100, atau bukan angka
- **KETIKA** Administrator menyimpan nilai
- **MAKA** sistem menolak nilai<br>**DAN** menandai baris yang perlu diperbaiki

#### AC-OP-003.05: Mempertahankan nilai yang tersimpan
- **DIBERIKAN** nilai angka dan huruf telah disimpan
- **KETIKA** Administrator membuka kembali kelas
- **MAKA** nilai tampil untuk mahasiswa yang benar

## US-OP-004: Ekspor Formulir Nilai

#### AC-OP-004.01: Mengekspor formulir kosong
- **DIBERIKAN** Administrator memilih formulir nilai kosong
- **KETIKA** ekspor dilakukan
- **MAKA** dokumen memuat identitas kelas, daftar peserta, ruang nilai, dan ruang tanda tangan

#### AC-OP-004.02: Mengekspor formulir terisi
- **DIBERIKAN** nilai mahasiswa telah tersimpan
- **KETIKA** Administrator memilih formulir nilai terisi dan mengekspornya
- **MAKA** dokumen menampilkan nilai sesuai kelas dan mahasiswa

#### AC-OP-004.03: Menggabungkan formulir nilai dengan daftar hadir ujian
- **DIBERIKAN** Administrator memilih pilihan penggabungan
- **KETIKA** ekspor dilakukan
- **MAKA** satu berkas memuat Formulir Nilai dan Daftar Hadir Ujian dari kelas yang sama

#### AC-OP-004.04: Menyiapkan dokumen siap cetak
- **DIBERIKAN** dokumen nilai akan dicetak
- **KETIKA** Administrator membuka hasil ekspor
- **MAKA** dokumen menyediakan ruang tanda tangan dosen terkait dan ukuran A4 atau F4

## US-AR-001: Pengarsipan Daftar Hadir Kuliah

#### AC-AR-001.01: Menyimpan pindai Daftar Hadir Kuliah
- **DIBERIKAN** Administrator memilih kelas dan jenis arsip Daftar Hadir Kuliah
- **KETIKA** Administrator mengunggah berkas PDF/JPG/JPEG/PNG maksimal 5 MB
- **MAKA** berkas tersimpan pada kelas dan jenis arsip yang dipilih<br>**DAN** status menjadi Diunggah

#### AC-AR-001.02: Menolak berkas dengan ukuran atau jenis yang salah
- **DIBERIKAN** berkas melebihi 5 MB atau jenisnya tidak diizinkan
- **KETIKA** Administrator mengunggah berkas
- **MAKA** sistem menolak berkas<br>**DAN** menampilkan batas ukuran atau jenis berkas yang diterima

#### AC-AR-001.03: Menangani kegagalan unggah
- **DIBERIKAN** penyimpanan berkas gagal
- **KETIKA** proses unggah berakhir
- **MAKA** status tidak berubah menjadi Diunggah<br>**DAN** pesan kegagalan ditampilkan

#### AC-AR-001.04: Memeriksa ulang berkas pengganti
- **DIBERIKAN** arsip Terverifikasi diganti dengan hasil pindai baru
- **KETIKA** berkas baru berhasil diunggah
- **MAKA** status menjadi Diunggah<br>**DAN** berkas baru memerlukan pemeriksaan ulang

## US-AR-002: Pengarsipan Daftar Hadir Ujian dan Nilai

#### AC-AR-002.01: Menyimpan pindai Daftar Hadir Ujian atau Nilai
- **DIBERIKAN** Administrator memilih kelas dan jenis arsip Daftar Hadir Ujian atau Nilai
- **KETIKA** Administrator mengunggah berkas PDF/JPG/JPEG/PNG maksimal 5 MB
- **MAKA** berkas tersimpan pada kelas dan jenis arsip yang benar<br>**DAN** status menjadi Diunggah

#### AC-AR-002.02: Menolak berkas yang tidak sesuai
- **DIBERIKAN** ukuran berkas melebihi 5 MB atau jenisnya tidak didukung
- **KETIKA** Administrator mengunggah berkas
- **MAKA** sistem menolak berkas<br>**DAN** menampilkan batas yang berlaku

#### AC-AR-002.03: Memisahkan status setiap jenis arsip
- **DIBERIKAN** Daftar Hadir Ujian dan Nilai diunggah untuk kelas yang sama
- **KETIKA** kedua unggahan berhasil
- **MAKA** setiap jenis arsip memiliki status dan catatan tersendiri

#### AC-AR-002.04: Memeriksa ulang berkas pengganti
- **DIBERIKAN** arsip Terverifikasi atau Ditolak akan diganti
- **KETIKA** berkas baru berhasil diunggah
- **MAKA** status berkas baru menjadi Diunggah<br>**DAN** berkas baru belum dianggap terverifikasi

## US-AR-003: Pelacakan Status Arsip

#### AC-AR-003.01: Menampilkan status sebelum unggah
- **DIBERIKAN** belum ada berkas untuk suatu jenis arsip
- **KETIKA** Administrator melihat rincian kelas
- **MAKA** status jenis arsip tersebut adalah Menunggu

#### AC-AR-003.02: Menandai berkas yang menunggu pemeriksaan
- **DIBERIKAN** berkas berhasil diunggah
- **KETIKA** Administrator melihat status arsip
- **MAKA** statusnya adalah Diunggah sampai keputusan pemeriksaan diberikan

#### AC-AR-003.03: Mencatat hasil pemeriksaan
- **DIBERIKAN** Administrator menerima atau menolak berkas
- **KETIKA** keputusan disimpan
- **MAKA** status berubah menjadi Terverifikasi atau Ditolak

#### AC-AR-003.04: Memisahkan status setiap jenis arsip
- **DIBERIKAN** satu kelas memiliki beberapa jenis arsip
- **KETIKA** Administrator melihat status kelas
- **MAKA** status Daftar Hadir Kuliah, Daftar Hadir Ujian, dan Nilai dapat dibedakan

## US-AR-004: Pemeriksaan Arsip

#### AC-AR-004.01: Membuka pratinjau arsip
- **DIBERIKAN** arsip berstatus Diunggah
- **KETIKA** Administrator membuka arsip
- **MAKA** sistem menampilkan pratinjau<br>**DAN** menampilkan identitas kelas serta jenis dokumen

#### AC-AR-004.02: Menerima arsip yang lengkap
- **DIBERIKAN** pratinjau dapat dibaca dan dokumen dinyatakan lengkap
- **KETIKA** Administrator memilih tindakan Verifikasi
- **MAKA** status menjadi Terverifikasi<br>**DAN** waktu pemeriksaan tercatat

#### AC-AR-004.03: Menolak arsip dengan alasan
- **DIBERIKAN** dokumen buram, salah, atau tidak lengkap
- **KETIKA** Administrator menolak arsip dengan mengisi alasan
- **MAKA** status menjadi Ditolak<br>**DAN** alasan tersimpan pada arsip

#### AC-AR-004.04: Mewajibkan alasan penolakan
- **DIBERIKAN** Administrator memilih tindakan penolakan tanpa mengisi alasan
- **KETIKA** keputusan disimpan
- **MAKA** sistem meminta alasan<br>**DAN** status arsip tidak berubah

#### AC-AR-004.05: Mencegah keputusan kedua untuk berkas yang sama
- **DIBERIKAN** status arsip bukan Diunggah dan tidak ada berkas baru
- **KETIKA** Administrator mencoba memberi keputusan pemeriksaan lagi
- **MAKA** sistem mencegah keputusan diterapkan pada berkas yang sama

#### AC-AR-004.06: Menangani pratinjau yang gagal
- **DIBERIKAN** pratinjau arsip tidak dapat ditampilkan
- **KETIKA** Administrator membuka arsip
- **MAKA** sistem menjelaskan kegagalan pratinjau<br>**DAN** menyediakan akses aman untuk membuka berkas

## US-AR-005: Rekapitulasi Kelengkapan Arsip

#### AC-AR-005.01: Menyaring rekapitulasi arsip
- **DIBERIKAN** data tersedia untuk beberapa semester atau program studi
- **KETIKA** Administrator memilih penyaring semester atau program studi
- **MAKA** statistik hanya mencakup kelas dan arsip yang sesuai

#### AC-AR-005.02: Menampilkan rincian status arsip
- **DIBERIKAN** ada data arsip pada cakupan yang dipilih
- **KETIKA** dasbor kelengkapan dimuat
- **MAKA** sistem menampilkan jumlah atau proporsi status Menunggu, Diunggah, Ditolak, dan Terverifikasi<br>**DAN** menampilkan rincian kelas serta jenis dokumen

#### AC-AR-005.03: Memperbarui rekapitulasi setelah perubahan
- **DIBERIKAN** status arsip berubah
- **KETIKA** dasbor atau rekapitulasi dimuat ulang
- **MAKA** ringkasan mencerminkan status terakhir yang tersimpan

#### AC-AR-005.04: Mengekspor rekapitulasi arsip
- **DIBERIKAN** Administrator meminta ekspor rekapitulasi
- **KETIKA** proses ekspor selesai
- **MAKA** berkas memuat semester, program studi, kelas, jenis arsip, dan status<br>**DAN** memuat catatan penolakan bila tersedia

#### AC-AR-005.05: Menangani cakupan tanpa data
- **DIBERIKAN** tidak ada data untuk penyaring yang dipilih
- **KETIKA** dasbor atau ekspor diminta
- **MAKA** sistem menampilkan keadaan kosong atau menghasilkan rekapitulasi kosong yang valid

## Kriteria Umum

#### AC-UMUM.01: Membatasi akses ke Administrator
- **DIBERIKAN** pengguna belum terautentikasi sebagai Administrator
- **KETIKA** pengguna mencoba memakai fungsi internal
- **MAKA** sistem menolak akses

#### AC-UMUM.02: Menampilkan data terakhir yang tersimpan
- **DIBERIKAN** perubahan data berhasil disimpan
- **KETIKA** daftar, rincian, dasbor, atau dokumen dibuka kembali
- **MAKA** sistem menampilkan data terbaru

#### AC-UMUM.03: Menangani operasi yang gagal
- **DIBERIKAN** suatu operasi gagal
- **KETIKA** sistem menampilkan hasil operasi
- **MAKA** sistem menjelaskan tindakan perbaikan<br>**DAN** mempertahankan data sebelumnya<br>**DAN** tidak menampilkan pesan berhasil

#### AC-UMUM.04: Memenuhi target waktu
- **DIBERIKAN** permintaan pengelolaan data atau ekspor berjalan pada kondisi normal
- **KETIKA** sistem memproses permintaan
- **MAKA** waktu tanggapan memenuhi target persyaratan nonfungsional pada PRD

