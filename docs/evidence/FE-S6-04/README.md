# Bukti visual FE-S6-04

Tangkapan layar Chromium untuk card **Akses Cepat Kelas** dan dialog pemilih
kelas pada `/dashboard`, dibandingkan dengan
[prototipe `dist`](../../../dist/index.html) pada lebar 1440, 900, dan 390 px.
Gambar dashboard dan dialog diambil dari build produksi yang dilayani stack
uji. Gambar keadaan kosong dan gagal berasal dari skenario Playwright
`dashboard-class-shortcuts`.

| Berkas | Isi |
| --- | --- |
| `dashboard-1440.png` | Card pada dashboard 1440 px, empat tombol dalam satu baris |
| `dashboard-900.png` | Card pada dashboard 900 px, tombol membungkus ke baris kedua |
| `dashboard-390.png` | Card pada dashboard 390 px, tombol membungkus tanpa overflow halaman |
| `dialog-1440.png` | Dialog DHK 1440 px dengan semester aktif terpilih dan daftar kelas |
| `dialog-900.png` | Dialog DHK 900 px, tiga filter tetap satu baris |
| `dialog-390.png` | Dialog DHK 390 px, filter bertumpuk dan daftar tetap di dalam dialog |
| `dialog-selected-390.png` | Hasil terpilih, **Buka tab** aktif, fokus kembali ke input |
| `dialog-empty.png` | Hasil kosong dijelaskan dan **Buka tab** tetap nonaktif |
| `dialog-error.png` | Kegagalan baca dijelaskan dan **Buka tab** tetap nonaktif |

## Pemeriksaan

- 1440, 900, dan 390 px: `document.documentElement.scrollWidth` sama dengan
  `clientWidth`, sehingga halaman tidak melebar.
- 390 px: empat tombol pintasan membungkus di dalam card. Dialog memakai lebar
  `min(620px, 94vw)`, filter menjadi satu kolom di bawah 761 px, dan daftar
  kelas bergulir di dalam dialog.
- Default semester: dua semester aktif pada fixture, dan dialog memilih
  semester aktif dengan tahun mulai terbaru. Dropdown tetap memuat semester
  lain, termasuk yang nonaktif.
- Filter turunan: mengganti semester mengosongkan pilihan kelas, Program Studi,
  dan Mata Kuliah. Mengganti filter lain mengosongkan pilihan kelas dan
  menonaktifkan **Buka tab** sampai ada hasil baru yang dipilih.
- Pencarian: kata kunci nama atau tahun angkatan diterapkan di server pada
  seluruh cakupan semester, Program Studi, dan Mata Kuliah sebelum hasil
  dibatasi 25 baris. Kelas urutan ke-30 pada fixture tetap ditemukan melalui
  tahun angkatan `2098`.
- Keyboard: `ArrowDown` membuka daftar dan memilih opsi pertama, `Enter`
  memilih opsi aktif, `Escape` menutup daftar saat fokus pada input, dan
  **Batal** mengembalikan fokus ke tombol pembuka.
- Tujuan: **DHK** membuka `/kelas/[kelasId]/dhk`, **DHUN**
  `/kelas/[kelasId]/dhu`, **Input Nilai** `/kelas/[kelasId]/nilai`, dan
  **Riwayat Arsip Kelas** `/kelas/[kelasId]/arsip` dengan ID kelas terpilih
  pada tab browser yang sama.
- Kegagalan: saat pembacaan kelas ditolak, dialog menampilkan pesan dan aksi
  **Coba lagi**. Setelah izin dipulihkan, daftar kembali tampil dan
  **Buka tab** tetap menunggu pilihan yang valid.

## Selisih yang disengaja dari mockup

- Opsi semester kosong berlabel **Pilih semester**, bukan **Semua semester**,
  karena kartu mensyaratkan pencarian dilakukan pada semester terpilih.
- Opsi semester aktif diberi akhiran **(aktif)** agar statusnya terbaca tanpa
  membuka Data Master.
- Status di bawah daftar menyebut `Menampilkan 25 dari 30 kelas` ketika hasil
  lebih banyak dari batas tampilan, supaya pencarian di luar halaman pertama
  tetap dapat dipahami.
- Daftar kelas berasal dari pembacaan server terfilter dan berurutan Nama Kelas
  lalu ID, bukan data prototipe di browser.
