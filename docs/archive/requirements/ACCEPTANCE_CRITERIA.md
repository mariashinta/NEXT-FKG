> **Arsip historis.** Kebutuhan aktif berada di [dokumen bisnis](../../business/acceptance-criteria.md). Isi dipertahankan untuk penelusuran rencana sebelumnya.

# Kriteria Penerimaan
**Sistem Manajemen Operasional Akademik Pascasarjana & Spesialis Kedokteran Gigi (NEXT)**

Dokumen pendamping [PRD](../../requirements/PRD.md) dan [Cerita Pengguna](USER_STORIES.md). Setiap kriteria memakai ID cerita yang sama dengan dokumen cerita pengguna.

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

#### AC-MD-002.03: Mendukung lebih dari satu semester aktif
- **DIBERIKAN** satu semester sudah berstatus aktif
- **KETIKA** Administrator mengaktifkan semester lain
- **MAKA** semester yang baru dipilih menjadi aktif<br>**DAN** semester yang sebelumnya aktif tetap dapat dipertahankan aktif (mendukung multi-semester aktif secara simultan)

#### AC-MD-002.04: Mencegah penghapusan semester yang memiliki kelas
- **DIBERIKAN** semester masih memiliki kelas
- **KETIKA** Administrator mencoba menghapus semester
- **MAKA** sistem menolak penghapusan<br>**DAN** kelas tetap tersimpan

## US-MD-003: Mata Kuliah

#### AC-MD-003.01: Membuat mata kuliah (Tanpa SKS)
- **DIBERIKAN** Administrator mengisi kode unik, nama, dan program studi yang valid (kolom SKS telah ditiadakan)
- **KETIKA** Administrator menyimpan data
- **MAKA** mata kuliah muncul pada daftar<br>**DAN** mata kuliah tersedia saat pembuatan kelas

#### AC-MD-003.02: Menolak kode atau relasi yang tidak valid
- **DIBERIKAN** kode mata kuliah sudah digunakan atau program studi tidak valid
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

#### AC-MD-004.03: Memperbarui dan menghapus data mahasiswa (Aksi Ubah & Hapus)
- **DIBERIKAN** data mahasiswa telah tersimpan pada tabel
- **KETIKA** Administrator mengelola data mahasiswa
- **MAKA** kolom aksi pada tabel hanya menampilkan tombol Ubah dan Hapus<br>**DAN** tombol Ubah membuka form perbaikan data serta tombol Hapus menghapus data mahasiswa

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

#### AC-MD-006.01: Menambahkan data dosen (NIP, Nama, Departemen)
- **DIBERIKAN** Administrator mengisi data dosen yang disederhanakan: NIP, nama lengkap, dan departemen (status kepegawaian & keahlian dihapus)
- **KETIKA** Administrator menyimpan data
- **MAKA** dosen tersimpan dengan status aktif<br>**DAN** tersedia pada daftar serta pilihan penugasan

#### AC-MD-006.02: Mencegah NIP ganda
- **DIBERIKAN** NIP sudah digunakan dosen lain
- **KETIKA** Administrator menambah atau mengubah data dosen
- **MAKA** sistem menolak penyimpanan<br>**DAN** menjelaskan bahwa NIP harus unik

#### AC-MD-006.03: Memperbarui data dosen melalui pop-up (Aksi Ubah & Hapus)
- **DIBERIKAN** data dosen telah tersimpan pada tabel
- **KETIKA** Administrator memilih tombol Ubah pada kolom aksi (yang hanya berisi Ubah dan Hapus)
- **MAKA** sistem menampilkan pop-up modal ubah data meliputi NIP, Nama, Departemen, dan Status dosen (Aktif/Tidak Aktif)<br>**DAN** perubahan tersimpan dengan benar ke database

#### AC-MD-006.04: Mencegah penghapusan dosen yang ditugaskan
- **DIBERIKAN** dosen sudah ditugaskan pada kelas
- **KETIKA** Administrator mencoba menghapus data dosen
- **MAKA** sistem menolak penghapusan<br>**DAN** riwayat penugasan tetap utuh

## US-MD-007: Impor Massal Dosen

#### AC-MD-007.01: Mengunduh templat dosen
- **DIBERIKAN** Administrator meminta templat impor dosen
- **KETIKA** sistem menyiapkan templat
- **MAKA** berkas memuat struktur kolom ringkas `nip,nama,departemen`

#### AC-MD-007.02: Mengimpor data dosen yang valid
- **DIBERIKAN** berkas lembar kerja atau CSV berisi baris dosen valid
- **KETIKA** Administrator mengunggah berkas
- **MAKA** sistem menyimpan baris valid<br>**DAN** menampilkan ringkasan hasil impor

#### AC-MD-007.03: Melewati NIP duplikat
- **DIBERIKAN** NIP sudah ada di pangkalan data atau berulang di dalam berkas
- **KETIKA** sistem memproses impor
- **MAKA** sistem melewati baris duplikat<br>**DAN** laporan mencantumkan nomor baris serta alasannya

#### AC-MD-007.04: Menolak berkas dosen yang tidak valid
- **DIBERIKAN** format tidak didukung, berkas rusak, atau kolom wajib (`nip,nama,departemen`) hilang
- **KETIKA** Administrator mengunggah berkas
- **MAKA** sistem menolak impor<br>**DAN** menampilkan pesan yang jelas

## US-KL-001: Pembuatan Kelas

#### AC-KL-001.01: Membuat kelas dengan nama otomatis berdasarkan jenjang, prodi, dan angkatan
- **DIBERIKAN** semester aktif, program studi, dan mata kuliah terkait tersedia
- **KETIKA** Administrator memilih Program Studi, memilih Tahun Angkatan dari dropdown, lalu menyimpan kelas
- **MAKA** nama kelas dibuat dengan format `<jenjang> - <kode program studi> - <tahun angkatan>` (contoh: kode prodi master `S2-MIKG` ditampilkan sebagai `S2 - MIKG - 2026`)<br>**DAN** nama tersebut tampil tanpa kode `KLS-` terpisah<br>**DAN** nama kelas serta tahun angkatan tersimpan bersama mata kuliah, program studi, dan semester yang dipilih

#### AC-KL-001.02: Menolak kelas tanpa data wajib
- **DIBERIKAN** belum ada semester aktif atau data wajib kelas belum lengkap
- **KETIKA** Administrator menyimpan kelas
- **MAKA** sistem tidak membuat kelas<br>**DAN** menjelaskan data yang perlu dilengkapi

#### AC-KL-001.03: Menampilkan kelas yang baru dibuat
- **DIBERIKAN** kelas berhasil disimpan
- **KETIKA** Administrator membuka daftar kelas
- **MAKA** kelas muncul pada daftar<br>**DAN** dapat dibuka ke halaman rincian

#### AC-KL-001.04: Memperbarui nama kelas saat program studi atau angkatan berubah
- **DIBERIKAN** Administrator mengubah Program Studi atau Tahun Angkatan pada informasi kelas
- **KETIKA** perubahan disimpan
- **MAKA** nama kelas dihitung ulang mengikuti jenjang, kode program studi, dan tahun angkatan terbaru

## US-KL-002: Pendaftaran Peserta Kelas

#### AC-KL-002.01: Mendaftarkan mahasiswa dengan filter prodi dan tahun angkatan
- **DIBERIKAN** Administrator membuka modal Tambah Peserta pada rincian kelas
- **KETIKA** Administrator memfilter mahasiswa berdasarkan Program Studi dan Tahun Angkatan, memilih mahasiswa, lalu menyimpan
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

#### AC-KL-003.01: Menetapkan satu PJMK dengan filter departemen
- **DIBERIKAN** Administrator memilih satu dosen sebagai PJMK dengan menggunakan filter departemen
- **KETIKA** penugasan disimpan
- **MAKA** dosen tampil sebagai PJMK pada rincian dan ringkasan kelas

#### AC-KL-003.02: Menetapkan dosen pengampu dengan filter departemen
- **DIBERIKAN** Administrator membuka pop-up Tambah Dosen Pengampu
- **KETIKA** Administrator menggunakan filter departemen, memilih dosen, dan menyimpannya
- **MAKA** semua dosen pengampu terpilih ditampilkan pada daftar penugasan kelas bersama Dosen PJMK

#### AC-KL-003.03: Menghapus dosen pengampu dari penugasan
- **DIBERIKAN** dosen pengampu terdaftar pada penugasan kelas
- **KETIKA** Administrator menekan tombol Delete / Hapus pada baris pengampu
- **MAKA** dosen pengampu dihapus dari penugasan kelas dan daftar langsung diperbarui

#### AC-KL-003.04: Dosen penguji ditiadakan (Pengampu = Penguji)
- **DIBERIKAN** penugasan tim pengajar kelas
- **KETIKA** Administrator meninjau penugasan atau dokumen ujian/nilai
- **MAKA** bagian daftar dosen penguji ditiadakan karena dosen pengampu otomatis bertindak sebagai dosen penguji

#### AC-KL-003.05: Memperbarui dokumen setelah penugasan berubah
- **DIBERIKAN** penugasan dosen pada kelas telah diubah dan disimpan
- **KETIKA** Administrator melihat ringkasan atau mengekspor dokumen
- **MAKA** sistem menggunakan susunan Dosen PJMK dan seluruh Dosen Pengampu terbaru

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

#### AC-OP-001.01: Menggunakan konteks kelas untuk dokumen DHK
- **DIBERIKAN** Administrator berada pada halaman Daftar Hadir Kuliah
- **KETIKA** Administrator membuka tab DHK pada rincian kelas
- **MAKA** pratinjau langsung tampil dengan kelas, mata kuliah, dan semester dari detail kelas<br>**DAN** halaman tidak menampilkan filter kelas, mata kuliah, atau semester<br>**DAN** pilihan format, tombol **Print**, dan **Unduh Dokumen** sejajar di header pratinjau

#### AC-OP-001.02: Mengunduh dokumen DHK
- **DIBERIKAN** kelas yang sedang dibuka memiliki peserta dan Administrator memilih format dokumen
- **KETIKA** Administrator menekan tombol **Print** atau **Unduh Dokumen** pada header pratinjau
- **MAKA** tombol **Print** membuka dialog cetak dan tombol **Unduh Dokumen** menghasilkan berkas sesuai format pilihan<br>**DAN** halaman tidak menampilkan Ringkasan Berkas Ekspor atau pilihan ukuran kertas

#### AC-OP-001.03: Memuat 16 pertemuan dan ruang tanda tangan
- **DIBERIKAN** berkas Daftar Hadir Kuliah berhasil dibuat
- **KETIKA** Administrator membuka dan memeriksa berkas
- **MAKA** berkas memuat identitas kelas, daftar peserta, pertemuan 1 sampai 16, rekapitulasi kehadiran, serta ruang tanda tangan Dosen PJMK

#### AC-OP-001.04: Memperbarui hasil ekspor
- **DIBERIKAN** data kelas atau peserta berubah dan tersimpan
- **KETIKA** Administrator mengekspor ulang daftar hadir
- **MAKA** berkas menggunakan data terbaru

#### AC-OP-001.05: Menangani kelas tanpa peserta
- **DIBERIKAN** kelas belum memiliki peserta
- **KETIKA** Administrator meminta ekspor daftar hadir
- **MAKA** sistem memberi tahu bahwa daftar peserta kosong<br>**DAN** tidak menghasilkan dokumen presensi yang menyesatkan

## US-OP-002: Ekspor Daftar Hadir Ujian dan Nilai (DHUN)

#### AC-OP-002.01: Menggunakan konteks kelas untuk dokumen DHUN
- **DIBERIKAN** Administrator berada pada halaman Daftar Hadir Ujian dan Nilai
- **KETIKA** Administrator membuka tab DHUN pada rincian kelas
- **MAKA** pratinjau langsung tampil dengan kelas, mata kuliah, dan semester dari detail kelas<br>**DAN** halaman tidak menampilkan filter kelas, mata kuliah, atau semester<br>**DAN** pilihan jenis ujian, format, tombol **Print**, dan **Unduh Dokumen** tampil pada header pratinjau; **Print** membuka dialog cetak dan **Unduh Dokumen** memakai format terpilih<br>**DAN** halaman tidak menampilkan Ringkasan Berkas Ekspor atau pilihan ukuran kertas

#### AC-OP-002.02: Memuat kolom presensi ujian dan nilai mahasiswa
- **DIBERIKAN** berkas DHUN berhasil dibuat
- **KETIKA** Administrator memeriksa berkas
- **MAKA** berkas memuat identitas kelas, daftar mahasiswa, kolom tanda tangan ujian, nilai angka (atau — bila tidak tersedia), nilai huruf, berita acara ujian, serta tanda tangan Dosen PJMK dan Dosen Pengampu

#### AC-OP-002.03: Memperbarui daftar peserta pada hasil ekspor
- **DIBERIKAN** daftar peserta berubah dan perubahan tersimpan
- **KETIKA** Administrator mengekspor ulang DHUN
- **MAKA** dokumen mengikuti daftar peserta dan nilai terbaru

#### AC-OP-002.04: Menangani kelas tanpa peserta
- **DIBERIKAN** kelas belum memiliki peserta
- **KETIKA** Administrator meminta ekspor DHUN
- **MAKA** sistem memberi tahu bahwa daftar peserta kosong

## US-OP-003: Pencatatan dan Konversi Nilai

#### AC-OP-003.01: Memilih metode input nilai
- **DIBERIKAN** Administrator membuka tab Input Nilai pada kelas
- **KETIKA** Administrator memilih metode Nilai angka atau Nilai huruf
- **MAKA** tabel menampilkan input yang sesuai untuk metode terpilih<br>**DAN** input angka menampilkan konversi huruf otomatis sesuai BR-005<br>**DAN** input huruf menyediakan pilihan A, B+, B, C+, C, D, dan E<br>**DAN** perubahan disimpan melalui satu tombol **Simpan nilai** di bawah tabel, sejajar di kanan dengan ringkasan jumlah mahasiswa dan validasi nilai

#### AC-OP-003.02: Mengonversi nilai angka pada ambang batas
- **DIBERIKAN** metode input Nilai angka dan nilai tepat 85, 75, 65, 55, 45, atau 35
- **KETIKA** sistem melakukan konversi
- **MAKA** nilai huruf berturut-turut adalah A, B+, B, C+, C, dan D

#### AC-OP-003.03: Mengonversi nilai angka tertinggi dan terendah
- **DIBERIKAN** metode input Nilai angka dan nilai 100 atau 0
- **KETIKA** sistem melakukan konversi
- **MAKA** nilai 100 menjadi A<br>**DAN** nilai 0 menjadi E

#### AC-OP-003.04: Menolak nilai tidak valid
- **DIBERIKAN** metode Nilai angka dengan nilai kurang dari 0, lebih dari 100, atau bukan angka, atau metode Nilai huruf dengan pilihan selain A/B+/B/C+/C/D/E
- **KETIKA** Administrator menyimpan perubahan
- **MAKA** sistem menolak nilai<br>**DAN** menandai baris yang perlu diperbaiki

#### AC-OP-003.05: Mempertahankan nilai yang tersimpan
- **DIBERIKAN** nilai angka atau huruf telah disimpan
- **KETIKA** Administrator membuka kembali kelas
- **MAKA** nilai tampil untuk mahasiswa yang benar bersama metode inputnya

#### AC-OP-003.06: Menampilkan nilai untuk kelas yang sedang dibuka
- **DIBERIKAN** Administrator membuka rincian kelas yang memiliki data nilai
- **KETIKA** Administrator membuka tab Input Nilai
- **MAKA** konteks kelas menampilkan nama kelas, mata kuliah, dan semester dari rincian yang dibuka<br>**DAN** tidak ada kontrol filter kelas, semester, atau mata kuliah<br>**DAN** daftar hanya menampilkan mahasiswa pada kelas tersebut<br>**DAN** sistem menampilkan keadaan kosong yang jelas bila kelas belum memiliki mahasiswa atau nilai

#### AC-OP-003.07: Menyimpan nilai huruf langsung tanpa nilai angka
- **DIBERIKAN** Administrator memilih metode Nilai huruf dan memilih A, B+, B, C+, C, D, atau E pada baris mahasiswa
- **KETIKA** Administrator menyimpan perubahan
- **MAKA** nilai huruf tersimpan tanpa membuat nilai angka<br>**DAN** kolom nilai angka pada pratinjau dan ekspor menampilkan — untuk baris tersebut<br>**DAN** nilai pada baris lain yang tidak diubah tetap tersimpan seperti semula

## US-OP-004: Ekspor Formulir Nilai dari Tab Input Nilai

#### AC-OP-004.01: Mencetak atau mengunduh formulir dari tab Input Nilai
- **DIBERIKAN** nilai mahasiswa telah tersimpan serta data Master Kelas, Mata Kuliah, dan Semester tersedia
- **KETIKA** Administrator membuka tab Input Nilai pada kelas tersebut, memilih format PDF atau Excel (.xlsx), lalu menekan Print atau Unduh Dokumen
- **MAKA** pratinjau Formulir Nilai Terisi langsung tampil dengan kelas, mata kuliah, dan semester dari detail kelas tanpa filter tambahan<br>**DAN** tombol Print dan Unduh Dokumen tampil sejajar di bagian atas pratinjau<br>**DAN** dokumen menampilkan identitas kelas, daftar mahasiswa, serta nilai angka dan nilai huruf terbaru yang tersimpan; nilai angka ditampilkan sebagai — untuk nilai yang dimasukkan langsung sebagai huruf
- **DAN** tidak ada menu atau halaman Formulir Nilai terpisah, pilihan ukuran kertas, formulir kosong, atau dokumen gabungan

#### AC-OP-004.02: Memperbarui formulir setelah nilai disimpan
- **DIBERIKAN** nilai mahasiswa telah diperbarui dan disimpan
- **KETIKA** Administrator membuka pratinjau atau mengunduh Formulir Nilai dari tab Input Nilai
- **MAKA** pratinjau dan dokumen menampilkan nilai terbaru secara konsisten

## US-AR-001: Pengarsipan Daftar Hadir Kuliah (DHK)

#### AC-AR-001.01: Menyimpan pindai Daftar Hadir Kuliah
- **DIBERIKAN** Administrator memilih kelas dan dokumen DHK
- **KETIKA** Administrator mengunggah berkas PDF/JPG/JPEG/PNG maksimal 5 MB
- **MAKA** berkas tersimpan pada kelas<br>**DAN** status menjadi Sudah Unggah

#### AC-AR-001.02: Menolak berkas dengan ukuran atau jenis yang salah
- **DIBERIKAN** berkas melebihi 5 MB atau jenisnya tidak diizinkan
- **KETIKA** Administrator mengunggah berkas
- **MAKA** sistem menolak berkas<br>**DAN** menampilkan batas ukuran atau jenis berkas yang diterima

#### AC-AR-001.03: Menangani kegagalan unggah
- **DIBERIKAN** penyimpanan berkas gagal
- **KETIKA** proses unggah berakhir
- **MAKA** status tetap Menunggu<br>**DAN** pesan kegagalan ditampilkan

#### AC-AR-001.04: Mengunggah DHK dari detail kelas
- **DIBERIKAN** Administrator membuka tab Arsip pada detail kelas
- **KETIKA** Administrator memilih jenis dokumen DHK dan berkas yang valid
- **MAKA** unggahan terhubung otomatis dengan kelas yang sedang dibuka<br>**DAN** menu Arsip global tetap hanya menampilkan data

## US-AR-002: Pengarsipan Daftar Hadir Ujian dan Nilai (DHUN)

#### AC-AR-002.01: Menyimpan pindai DHUN
- **DIBERIKAN** Administrator memilih kelas dan dokumen DHUN
- **KETIKA** Administrator mengunggah berkas PDF/JPG/JPEG/PNG maksimal 5 MB
- **MAKA** berkas tersimpan pada kelas<br>**DAN** status menjadi Sudah Unggah

#### AC-AR-002.02: Menolak berkas yang tidak sesuai
- **DIBERIKAN** ukuran berkas melebihi 5 MB atau jenisnya tidak didukung
- **KETIKA** Administrator mengunggah berkas
- **MAKA** sistem menolak berkas<br>**DAN** menampilkan batas yang berlaku

#### AC-AR-002.03: Memisahkan dokumen DHK dan DHUN
- **DIBERIKAN** dokumen yang diarsipkan hanya terdiri dari 2 jenis: DHK dan DHUN
- **KETIKA** unggahan dilakukan
- **MAKA** status unggah DHK dan DHUN dikelola secara independen pada setiap kelas

#### AC-AR-002.04: Mengunggah DHUN dari detail kelas
- **DIBERIKAN** Administrator membuka tab Arsip pada detail kelas
- **KETIKA** Administrator memilih jenis dokumen DHUN dan berkas yang valid
- **MAKA** unggahan terhubung otomatis dengan kelas yang sedang dibuka<br>**DAN** unggahan masuk sebagai record riwayat baru

## US-AR-003: Pelacakan Status Arsip

#### AC-AR-003.01: Menampilkan status sebelum unggah (Menunggu)
- **DIBERIKAN** belum ada berkas diunggah untuk DHK atau DHUN
- **KETIKA** Administrator melihat status arsip
- **MAKA** status dokumen adalah Menunggu

#### AC-AR-003.02: Menampilkan status setelah unggah (Sudah Unggah)
- **DIBERIKAN** berkas DHK atau DHUN berhasil diunggah
- **KETIKA** Administrator melihat status arsip
- **MAKA** status dokumen berubah menjadi Sudah Unggah (status dokumen hanya 2: Sudah Unggah dan Menunggu)

#### AC-AR-003.03: Menampilkan identitas dan status arsip pada tabel
- **DIBERIKAN** Administrator membuka menu Arsip
- **KETIKA** tabel arsip ditampilkan
- **MAKA** tabel memuat Semester, Kelas, Mata Kuliah, Program Studi, DHK, DHUN, Kelengkapan, Pembaruan Terakhir, dan Riwayat
- **DAN** tautan Lihat riwayat membuka daftar unggahan untuk kelas pada baris tersebut<br>**DAN** menu ini tidak menyediakan aksi unggah, edit, atau hapus

#### AC-AR-003.04: Memperbarui tanggal perubahan arsip
- **DIBERIKAN** dokumen pada suatu kelas diunggah, diunggah ulang, atau dihapus
- **KETIKA** aksi berhasil
- **MAKA** kolom Pembaruan Terakhir untuk kelas tersebut menampilkan tanggal perubahan terbaru

#### AC-AR-003.05: Menampilkan riwayat khusus kelas
- **DIBERIKAN** Administrator membuka tab Arsip Digital pada detail kelas tertentu
- **KETIKA** riwayat ditampilkan
- **MAKA** hanya record milik kelas tersebut yang muncul, dengan unggahan terbaru di urutan pertama
- **DAN** beberapa record DHK dan beberapa record DHUN dapat tampil untuk kelas yang sama

## US-AR-004: Pengelolaan dan Edit Arsip Digital

#### AC-AR-004.01: Aksi pada setiap record riwayat
- **DIBERIKAN** riwayat arsip kelas ditampilkan
- **KETIKA** Administrator melihat sebuah record
- **MAKA** tersedia aksi Pratinjau dan Hapus untuk record tersebut di detail kelas<br>**DAN** menu Arsip global hanya menyediakan tampilan data dan tautan menuju riwayat

#### AC-AR-004.02: Pratinjau dokumen arsip
- **DIBERIKAN** berkas arsip telah diunggah
- **KETIKA** Administrator memilih tombol Pratinjau pada record riwayat
- **MAKA** sistem menampilkan pratinjau dokumen (PDF/gambar) secara jelas

#### AC-AR-004.03: Menambahkan versi baru ke riwayat arsip
- **DIBERIKAN** Administrator membuka tab Arsip pada detail kelas dan memilih Unggah dokumen untuk jenis arsip yang sama
- **KETIKA** berkas baru diunggah
- **MAKA** berkas baru disimpan sebagai record riwayat baru<br>**DAN** berkas lama tetap tercatat dan dapat ditelusuri

#### AC-AR-004.04: Menghapus dokumen arsip
- **DIBERIKAN** dokumen arsip telah terunggah
- **KETIKA** Administrator memilih tombol Hapus pada record dan mengonfirmasi penghapusan
- **MAKA** hanya record dan berkas yang dipilih dihapus dari penyimpanan<br>**DAN** status menjadi Menunggu hanya jika tidak ada record lain untuk jenis dokumen tersebut

## US-AR-005: Rekapitulasi Kelengkapan Arsip

#### AC-AR-005.01: Menyaring rekapitulasi arsip
- **DIBERIKAN** data tersedia untuk beberapa semester atau program studi
- **KETIKA** Administrator memilih penyaring semester atau program studi
- **MAKA** statistik hanya mencakup kelas dan 2 jenis arsip (DHK dan DHUN) yang sesuai

#### AC-AR-005.02: Menampilkan rincian status arsip (Sudah Unggah & Menunggu)
- **DIBERIKAN** ada data arsip pada cakupan yang dipilih
- **KETIKA** dasbor kelengkapan dimuat
- **MAKA** sistem menampilkan jumlah kelengkapan per kelas (skala X dari 2 dokumen)<br>**DAN** menampilkan rincian kelas serta status DHK dan DHUN

#### AC-AR-005.03: Memperbarui rekapitulasi setelah perubahan
- **DIBERIKAN** status arsip berubah (unggah baru, edit, atau hapus)
- **KETIKA** dasbor atau rekapitulasi dimuat ulang
- **MAKA** ringkasan mencerminkan status terakhir yang tersimpan

#### AC-AR-005.04: Mengekspor rekapitulasi arsip
- **DIBERIKAN** Administrator meminta ekspor rekapitulasi
- **KETIKA** proses ekspor selesai
- **MAKA** berkas memuat semester, program studi, kelas, status DHK, status DHUN, dan persentase kelengkapan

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

