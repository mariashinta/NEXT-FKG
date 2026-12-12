# Bukti visual FE-S6-05

Tangkapan layar Chromium untuk katalog **Program Studi**, **Tahun Ajaran &
Semester**, dan **Mata Kuliah**, dibandingkan dengan
[prototipe `dist`](../../../dist/screens/program-studi.html),
[`semester.html`](../../../dist/screens/semester.html), dan
[`mata-kuliah.html`](../../../dist/screens/mata-kuliah.html) pada lebar 1440,
900, dan 390 px. Semua gambar diambil dari build produksi yang dilayani stack
uji dengan data sintetis yang dibersihkan setelah pengambilan gambar.

| Berkas | Isi |
| --- | --- |
| `program-studi-1440.png` | Header, toolbar, tabel, dan paginasi Program Studi 1440 px |
| `program-studi-900.png` | Tabel bergulir di dalam card pada 900 px |
| `program-studi-390.png` | Header bertumpuk, tombol selebar kolom, tabel bergulir pada 390 px |
| `program-studi-dialog-1440.png` | Dialog tambah program studi 1440 px |
| `program-studi-dialog-390.png` | Dialog tambah program studi 390 px, formulir satu kolom |
| `program-studi-focus-390.png` | Cincin fokus keyboard pada tombol tambah |
| `tahun-ajaran-1440.png` | Header, notice, status Aktif/Nonaktif, dan aksi baris 1440 px |
| `tahun-ajaran-900.png` | Tabel semester pada 900 px |
| `tahun-ajaran-390.png` | Notice dan tabel semester bertumpuk pada 390 px |
| `tahun-ajaran-dialog-1440.png` | Dialog tambah semester 1440 px |
| `tahun-ajaran-dialog-390.png` | Dialog tambah semester 390 px dengan fokus awal pada tahun mulai |
| `mata-kuliah-1440.png` | Toolbar, tabel, dan Program Studi per baris pada 1440 px |
| `mata-kuliah-900.png` | Tabel mata kuliah bergulir di dalam card pada 900 px |
| `mata-kuliah-390.png` | Toolbar dan tabel mata kuliah pada 390 px |
| `mata-kuliah-dialog-1440.png` | Dialog tambah mata kuliah 1440 px |
| `mata-kuliah-dialog-390.png` | Dialog tambah mata kuliah 390 px |
| `mata-kuliah-empty-1440.png` | Keadaan kosong saat pencarian tidak menemukan mata kuliah |

## Pemeriksaan

- 1440, 900, dan 390 px: `document.documentElement.scrollWidth` sama dengan
  `clientWidth` pada ketiga halaman, sehingga halaman tidak melebar.
- 390 px: tabel bergulir horizontal di dalam card (`scrollWidth` 680 untuk
  Program Studi dan Semester, 703 untuk Mata Kuliah; `clientWidth` 358) tanpa
  memperlebar halaman.
- Header: label **Data master**, judul, dan pengantar mengikuti mockup. Pada
  390 px tombol aksi berada di bawah judul dan selebar kolom.
- Toolbar: pencarian dan filter memakai kontrol bersama. Pada 390 px pencarian
  dan filter bertumpuk.
- Status: semester aktif dan nonaktif memakai badge pola yang sama dengan
  mockup. Aksi baris memakai tombol kecil **Ubah** dan **Hapus**; **Lihat**
  dipertahankan karena aksi rincian sudah tersedia sebelumnya.
- Kontras: judul kolom memakai `#506174` pada latar `#fcfdfe` (6.24:1).
  `test/e2e/master-data-catalog.spec.ts` mengukur ketiga katalog pada 390 px
  dan mensyaratkan rasio minimal 4.5:1.
- Kegagalan baca semester: pesan galat tampil tanpa ringkasan `0 periode
  akademik` atau `0 semester aktif`, sehingga keadaan gagal berbeda dari
  daftar kosong.
- Dialog: fokus awal masuk ke field pertama (`program-code`,
  `semester-start-year`, `course-code`), `Escape` menutup dialog, dan fokus
  kembali ke tombol pembuka. Tombol tutup, batal, dan simpan tetap dapat
  dijangkau dengan Tab.
- Keadaan kosong: pencarian tanpa hasil menampilkan judul, penjelasan, dan
  jumlah hasil nol.

## Selisih yang disengaja dari mockup

- Kolom **Status** pada Program Studi dan Mata Kuliah tidak ditampilkan karena
  `ProgramDto` dan `CourseDto` tidak memiliki status dan tabel PostgreSQL-nya
  tidak menyimpan status. Menambah kolom itu memerlukan perubahan model data
  dan kontrak API di luar kartu frontend ini. Status ditampilkan pada Semester,
  satu-satunya entitas katalog ini yang memiliki field status.
- Kolom **Mulai** dan **Selesai** pada Semester tidak ditampilkan karena
  `SemesterDto` hanya menyimpan tahun mulai dan tahun selesai, bukan tanggal.
- Tombol **Cari** pada Mata Kuliah dipertahankan karena pencarian berjalan di
  server pada seluruh mata kuliah, termasuk yang berada di luar 100 baris
  pertama. Mockup memakai filter langsung di browser.
- Tinggi kontrol 40–44 px dan teks input 16 px dipakai agar target sentuh dan
  keterbacaan tetap terjaga; mockup memakai kontrol sekitar 33 px dan teks
  11 px.
- Notice mode demo pada Program Studi dipertahankan di bawah pengantar mockup
  agar administrator tetap tahu perubahan data tidak tersimpan.
- Paginasi Mata Kuliah tetap berupa satu pembacaan server hingga 100 baris
  dengan pencarian; kontrol halaman tidak ditambahkan karena kartu ini
  mempertahankan perilaku daftar yang ada.
