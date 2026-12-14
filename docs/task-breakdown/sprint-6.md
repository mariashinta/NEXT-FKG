# Sprint 6 — Penyelarasan tampilan dengan `dist`

Selaraskan semua halaman produksi yang punya padanan di prototipe. Gunakan `dist` sebagai acuan layout, warna, tipografi, dan breakpoint. Pertahankan data, izin, URL, dan perilaku bisnis produksi. Terapkan gaya pada keadaan normal, pemuatan, kosong, gagal, dan dialog yang tersedia.

Sprint ini berjalan dalam dua tahap. Navigasi, Login, dan Dashboard menetapkan pola bersama. Setelah peninjauan visual tahap pertama, terapkan pola tersebut ke Data Master, Manajemen Kelas, Dokumen Operasional, Nilai, dan Arsip.

### Tahap pertama — Navigasi, Login, dan Dashboard

Kerjakan satu workcard per PR. Gunakan [rencana eksekusi](../decisions/2026-12-11-rencana-eksekusi-tampilan-dist.md) untuk rincian implementasi dan [mockup](../../dist/index.html) untuk pembandingan visual pada lebar 1440, 900, dan 390 px.

| Card ID | Judul | Jenis | Prasyarat | AC | Rincian |
| --- | --- | --- | --- | --- | --- |
| FE-S6-01 | Selaraskan navigasi dan gaya bersama | Frontend | Layout admin yang tersedia | AC-UI-001.01, AC-AUTH-001.04 | [Card 1](../decisions/2026-12-11-rencana-eksekusi-tampilan-dist.md#card-1--navigasi-dan-gaya-bersama) |
| FE-S6-02 | Selaraskan tampilan Login | Frontend | FE-S6-01 | AC-UI-001.02, AC-AUTH-001.01, AC-AUTH-001.02 | [Card 2](../decisions/2026-12-11-rencana-eksekusi-tampilan-dist.md#card-2--login) |
| FE-S6-03 | Selaraskan Dashboard dan tampilkan kelas semester aktif | Wiring | FE-S6-01 dan FE-S5-02 | AC-UI-001.03, AC-DASH-001.01, AC-DASH-001.02, AC-DASH-001.03 | [Card 3](../decisions/2026-12-11-rencana-eksekusi-tampilan-dist.md#card-3--dashboard-dan-tabel-kelas-aktif) |
| FE-S6-04 | Hubungkan Akses Cepat Kelas | Wiring | FE-S6-03 | AC-UI-001.04 | [Card 4](../decisions/2026-12-11-rencana-eksekusi-tampilan-dist.md#card-4--akses-cepat-kelas) |

#### AC-UI-001.01 — Navigasi admin mengikuti mockup

Saat admin membuka halaman privat, sidebar tetap tampil pada lebar 900 dan 1440 px, sedangkan menu di 390 px membuka drawer. Tautan membuka rute produksi dan rute yang aktif ditandai, termasuk saat membuka detail kelas atau layar impor. Escape menutup drawer dan mengembalikan fokus ke tombol pembuka. Aksi keluar mengakhiri sesi sesuai AC autentikasi.

#### AC-UI-001.02 — Layout Login mengikuti mockup

Saat pengguna membuka Login, panel identitas dan form tampil berdampingan pada lebar 900 dan 1440 px. Pada 390 px form tampil satu kolom. Pengiriman form tetap menggunakan POST saat JavaScript dimatikan. Kredensial benar dan salah ditangani sesuai AC autentikasi.

#### AC-UI-001.03 — Dashboard menampilkan tabel kelas dan ringkasan arsip

Saat ada kelas pada semester aktif, Dashboard menampilkan empat metrik, maksimal tiga kelas dari seluruh semester aktif, dan ringkasan kelengkapan yang cocok dengan status DHK/DHUN dari data aplikasi. Saat cakupan kosong, Dashboard menampilkan keadaan kosong. Saat pembacaan tabel atau arsip gagal, bagian terkait menampilkan pesan pemulihan dan data yang berhasil dibaca tetap terlihat. Pada 390 px, tabel yang lebar dapat digulir di dalam card.

#### AC-UI-001.04 — Pintasan membuka tab untuk kelas terpilih

Saat admin membuka salah satu dari empat pintasan, dialog memilih semester aktif jika tersedia dan menampilkan pilihan program studi serta mata kuliah sesuai filter. Pencarian nama kelas atau tahun angkatan mencakup kelas di luar halaman pertama. Saat filter berubah, pilihan kelas yang sudah tidak cocok dibersihkan. Setelah admin memilih hasil, **Buka tab** membuka DHK, DHUN, Input Nilai, atau Riwayat Arsip untuk ID kelas tersebut. Hasil kosong dan kegagalan pembacaan dijelaskan di dialog, dengan aksi pembukaan tab tetap nonaktif sampai ada pilihan yang valid.

### Tahap kedua — Halaman modul dan verifikasi lintas layar

Mulai dari FE-S6-05 setelah FE-S6-01 sampai FE-S6-04 selesai dan tampilan tahap pertama ditinjau. Setiap kartu bertanggung jawab atas dialog, formulir, tabel, dan keadaan yang muncul pada halaman dalam cakupannya. Gunakan pola bersama dari tahap pertama sebelum menambah komponen.

| Card ID | Judul dan cakupan | Prasyarat | AC dan verifikasi |
| --- | --- | --- | --- |
| FE-S6-05 | **Katalog Data Master.** Selaraskan [Program Studi](../../dist/screens/program-studi.html), [Tahun Ajaran & Semester](../../dist/screens/semester.html), dan [Mata Kuliah](../../dist/screens/mata-kuliah.html) pada rute `/master-data/program-studi`, `/master-data/tahun-ajaran`, dan `/master-data/mata-kuliah`. Samakan pola header, toolbar, tabel, status, dan dialog. | FE-S6-01–04 | **AC-UI-001.05** Ketiga daftar dan dialog mengikuti mockup. Pencarian, filter, paginasi, tambah, ubah, serta aksi yang tersedia tetap bekerja. |
| FE-S6-06 | **Mahasiswa dan Dosen.** Selaraskan [Mahasiswa](../../dist/screens/mahasiswa.html) dan [Dosen](../../dist/screens/dosen.html) pada rute `/master-data/mahasiswa` dan `/master-data/dosen`. Gunakan ulang pola dari FE-S6-05. | FE-S6-05 | **AC-UI-001.06** Daftar, filter, formulir, dan aksi baris sesuai mockup. Data hasil tambah atau ubah tampil setelah operasi berhasil dan kegagalan tetap terlihat. |
| FE-S6-07 | **Impor Data Master.** Selaraskan [Impor Mahasiswa](../../dist/screens/impor-mahasiswa.html) dan [Impor Dosen](../../dist/screens/impor-dosen.html) pada kedua rute `/master-data/.../impor`. | FE-S6-06 | **AC-UI-001.07** Pemilihan file, pratinjau, hasil validasi, konfirmasi, dan laporan hasil mengikuti mockup. Uji satu impor berhasil dan satu file invalid untuk masing-masing entitas. |
| FE-S6-08 | **Daftar dan detail kelas.** Selaraskan [Manajemen Kelas](../../dist/screens/kelas.html) dan [Info Kelas](../../dist/screens/kelas-detail.html) pada `/kelas` dan `/kelas/[kelasId]`. Selaraskan hero dan navigasi tab bersama. | FE-S6-05 | **AC-UI-001.08** Daftar, filter, form kelas, info kelas, dan tab aktif mengikuti mockup. Tautan tab mempertahankan ID kelas dan tab tetap dapat dijangkau pada layar sempit. |
| FE-S6-09 | **Peserta dan penugasan dosen.** Selaraskan [Peserta Kelas](../../dist/screens/peserta-kelas.html) dan [Penugasan Dosen](../../dist/screens/penugasan-dosen.html) pada tab `mahasiswa` dan `dosen`. | FE-S6-08 | **AC-UI-001.09** Toolbar, tabel, dialog peserta, serta pembagian PJMK dan dosen pengampu mengikuti mockup. Verifikasi penambahan dan penghapusan peserta serta perubahan penugasan pada kelas yang dibuka. |
| FE-S6-10 | **DHK, DHUN, dan Input Nilai.** Selaraskan [DHK](../../dist/screens/presensi-dhk.html), [DHUN](../../dist/screens/presensi-dhu.html), dan [Nilai](../../dist/screens/nilai.html) pada tab `dhk`, `dhu`, dan `nilai`. Pertahankan Formulir Nilai Terisi di tab Nilai. | FE-S6-08 | **AC-UI-001.10** Pratinjau dan toolbar ekspor mengikuti mockup, termasuk tata letak pada layar sempit. Pemilihan jenis ujian, cetak, unduh PDF/Excel, dan simpan nilai angka atau huruf tetap bekerja untuk kelas aktif. |
| FE-S6-11 | **Arsip global dan arsip kelas.** Gunakan [Arsip](../../dist/screens/arsip.html) untuk `/arsip/verifikasi` dan [Arsip Kelas](../../dist/screens/arsip-kelas.html) untuk tab `arsip`. Pertahankan satu layar Arsip global yang melayani rekap serta verifikasi. | FE-S6-08 | **AC-UI-001.11** Ringkasan, filter, status, dan ekspor Arsip global mengikuti mockup. Riwayat kelas serta dialog unggah, pratinjau, dan hapus tetap beroperasi pada berkas yang dipilih. |
| FE-S6-12 | **Verifikasi dan perbaiki selisih lintas layar.** Bandingkan semua rute dalam sprint dengan mockup pada lebar 1440, 900, dan 390 px, lalu jalankan regresi aplikasi. | FE-S6-01–11 | **AC-UI-001.12** Setiap layar memiliki bukti pembandingan visual atau catatan pengecualian. Uji navigasi, fokus keyboard, dialog, overflow tabel, dan keadaan kosong atau gagal yang relevan. Jalankan pemeriksaan proyek sesuai [rencana eksekusi](../decisions/2026-12-11-rencana-eksekusi-tampilan-dist.md#verifikasi-akhir-dan-handoff). |

### Tindak lanjut operasional

| Card ID | Judul dan cakupan | Prasyarat | AC dan verifikasi |
| --- | --- | --- | --- |
| [FE-S6-13](https://github.com/mariashinta/NEXT-FKG/issues/210) | **Status nilai mahasiswa dan kehadiran dosen.** Terapkan alur serta tampilan [Input Nilai](../../dist/screens/nilai.html) dan [Penugasan Dosen](../../dist/screens/penugasan-dosen.html) pada aplikasi produksi. | FE-S6-09, FE-S6-10 | AC-UI-001.13. Bandingkan dengan `dist` pada lebar 1440, 900, dan 390 px. |
| [FE-S6-14](https://github.com/mariashinta/NEXT-FKG/issues/212) | **Pulihkan penyimpanan Program Studi ke basis data.** Halaman `/master-data/program-studi` masih memakai `programStudiFixtures` dan state komponen, sehingga tambah dan ubah hilang setelah muat ulang serta hapus selalu ditolak dengan pesan mode demo. Sambungkan halaman, layar, dan dialog ke `programDataService` melalui `createProgramAction`, `updateProgramAction`, dan `removeProgramAction`; hapus fixture dan spanduk mode demo; lalu muat ulang daftar dari basis data setelah komit. | FE-S6-05, BE-S1-02 | AC-MD-001.01, AC-MD-001.02, AC-MD-001.03, AC-MD-001.04. Versi yang dibatalkan: FE-S1-04 (#109). Tambah, muat ulang, ubah, dan hapus satu prodi dari data uji terisolasi. Tolak kode duplikat, input tidak valid, dan hapus prodi yang masih dirujuk. |

#### AC-UI-001.13 — Status nilai dan kehadiran mengikuti prototipe

- Setiap baris mahasiswa memiliki dropdown **Status nilai** dengan pilihan **Belum Input**, **Sementara**, dan **Final**. Ubah dua baris ke status berbeda, muat ulang, lalu pastikan kedua status tersimpan secara independen. Nilai Final masih bisa diedit dan **Status penyimpanan** masih tampil di kolom tersendiri.
- Di tab **Dosen**, kartu daftar hadir berada di atas kartu jumlah kehadiran. Tombol **Unggah scan** sejajar dengan input berkas, termasuk pada 390 px. Dua unggahan yang valid masuk ke riwayat kelas yang sama dan tersedia kembali setelah muat ulang. **Pratinjau** membuka dialog untuk berkas yang dipilih dan **Cetak** membuka berkas tersebut untuk dicetak melalui browser. Periksa keadaan kosong, format yang tidak didukung, dan batas 5 MB.
- Admin dapat menyimpan total per dosen per kelas sebelum mengunggah scan. Uji kolom kosong, 0, dan angka di atas 16. Tolak angka negatif dan pecahan. Pastikan kelas lain memiliki rekap dan riwayatnya sendiri.

### Padanan prototipe dan batas sprint

- `rekap-arsip.html` dan `verifikasi-arsip.html` merupakan padanan untuk layar Arsip global yang sama. Gunakan `arsip.html` sebagai rujukan visual utama dan pertahankan perilaku rekap yang tersedia.
- `pengaturan.html` dan kontrol notifikasi tetap tercatat sebagai bagian prototipe yang memerlukan keputusan produk. Tahap ini mencakup tampilan yang sudah punya rute produksi dan penambahan tabel serta pintasan Dashboard yang telah disepakati.
- Pertahankan rute pengalihan `/` dan `/operasional/formulir-nilai` sebagai pengalihan. Tampilan Formulir Nilai Terisi diselaraskan bersama tab `nilai`.
