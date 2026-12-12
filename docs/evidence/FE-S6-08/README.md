# Bukti visual FE-S6-08

Tangkapan layar Chromium untuk [Manajemen Kelas](../../../dist/screens/kelas.html) pada
`/kelas` dan [Info Kelas](../../../dist/screens/kelas-detail.html) pada
`/kelas/[kelasId]`, dibandingkan dengan prototipe `dist` pada lebar 1440, 900, dan
390 px. Gambar diambil dari build produksi yang dilayani stack uji dengan data
sintetis yang dibersihkan setelah pengambilan gambar.

| Berkas | Isi |
| --- | --- |
| `kelas-1440.png` | Header, notice semester aktif, toolbar filter, tabel, dan footer daftar kelas 1440 px |
| `kelas-900.png` | Toolbar dan tabel kelas pada 900 px |
| `kelas-390.png` | Header bertumpuk, tombol selebar kolom, toolbar, dan tabel bergulir pada 390 px |
| `kelas-dialog-1440.png` | Dialog **Tambah kelas** dengan grid dua kolom 1440 px |
| `kelas-dialog-390.png` | Dialog **Tambah kelas** satu kolom pada 390 px |
| `kelas-detail-1440.png` | Hero kelas, tab aktif, informasi akademik, akses cepat, penugasan dosen, dan status arsip 1440 px |
| `kelas-detail-900.png` | Detail kelas dengan panel samping bertumpuk pada 900 px |
| `kelas-detail-390.png` | Detail kelas satu kolom dan tab yang dapat digulir pada 390 px |
| `kelas-detail-dialog-1440.png` | Dialog **Ubah informasi kelas** dengan Mata Kuliah tersimpan 1440 px |
| `kelas-detail-dialog-390.png` | Dialog **Ubah informasi kelas** satu kolom pada 390 px |
| `kelas-empty-390.png` | Keadaan kosong setelah filter Program Studi tanpa kelas |
| `kelas-error-390.png` | Pesan kegagalan filter yang tidak sah |
| `kelas-detail-focus-390.png` | Fokus keyboard pada tab **Arsip Digital** di layar sempit |

## Pemeriksaan

- 1440, 900, dan 390 px: `document.documentElement.scrollWidth` sama dengan
  `clientWidth` pada `/kelas` dan `/kelas/[kelasId]`, sehingga halaman tidak
  melebar.
- 390 px: tabel kelas bergulir horizontal di dalam card tanpa memperlebar
  halaman. Toolbar membungkus filter dan tombol **Terapkan filter**.
- Tab detail: ketujuh tautan mempertahankan `/kelas/[kelasId]`, tab aktif diberi
  `aria-current="page"`, dan nav bergulir horizontal pada 390 px. Setiap tautan
  dapat difokuskan dengan keyboard dan tetap membawa ID kelas.
- Hero: monogram jenjang, nama mata kuliah, status semester, nama kelas, kode
  mata kuliah, program studi, dan semester mengikuti mockup.
- Info kelas: kartu **Informasi akademik** memuat semester, peserta, program
  studi, tahun angkatan, dan mata kuliah. **Akses Cepat Kelas** menautkan DHK,
  DHUN, Input Nilai, dan Riwayat Arsip dengan ID kelas yang sama.
- Penugasan dosen menampilkan PJMK dan dosen pengampu dari konteks kelas. Status
  arsip membaca riwayat kelas dan menampilkan **Sudah Unggah** atau
  **Menunggu**.
- Dialog: **Tambah kelas** dan **Ubah informasi kelas** memakai grid dua kolom
  pada lebar lebar dan satu kolom pada 390 px. Dialog ubah memuat Mata Kuliah
  tersimpan sebelum disunting.
- Penurunan data: filter semester, program studi, paginasi, tombstone PJMK,
  jumlah peserta nol, keadaan kosong, dan kegagalan filter tetap berperilaku
  seperti sebelumnya.

## Selisih yang disengaja dari mockup

- Toolbar mockup memuat pencarian teks. `listClasses` hanya menerima filter
  semester dan program studi, dan AC-KL-004.02 meminta filter itu. Pencarian
  teks pada daftar memerlukan perubahan kontrak dan pembacaan server di luar
  kartu frontend ini, jadi toolbar memakai kedua filter yang tersedia dan
  tombol **Terapkan filter** agar tetap bekerja tanpa JavaScript.
- Kolom **Peserta** menampilkan jumlah peserta aktif, bukan `x dari kapasitas`.
  `ClassContext` tidak membawa kapasitas Program Studi; menambahkannya
  memerlukan perubahan kontrak DTO dan pembacaan kelas.
- Aksi baris mempertahankan tombol kecil **Ubah** di samping **Rincian** agar
  penyuntingan tetap dapat dijangkau dari daftar. Mockup hanya menampilkan
  **Rincian**; pada detail, **Ubah informasi** ada di hero seperti mockup.
- Tinggi kontrol 36–44 px dan teks input 16 px dipakai agar target sentuh dan
  keterbacaan terjaga; mockup memakai kontrol sekitar 33 px dan teks 11 px.
- Status arsip pada detail membaca riwayat kelas yang nyata. Kelas tanpa
  unggahan menampilkan **Menunggu** untuk DHK dan DHUN.
