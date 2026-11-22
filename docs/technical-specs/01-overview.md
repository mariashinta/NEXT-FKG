# 01. Gambaran Umum

## 1.1 Tujuan

NEXT-FKG membantu Administrator Akademik FKG mengelola data program pascasarjana dan spesialis, peserta dan dosen per kelas, nilai, dokumen siap cetak, serta arsip pindai DHK dan DHUN. Paket ini menetapkan rancangan implementasi untuk lima sprint yang dicakup [cerita pengguna](../business/user-story.md) dan [indeks AC](../business/acceptance-criteria.md).

> **Istilah dan bahasa**
>
> Istilah antarmuka mengikuti dokumen bisnis dalam bahasa Indonesia. Nama entitas SQL mengikuti istilah akademik yang sudah dipakai repo. Tipe dan operasi teknis memakai nama berbahasa Inggris secara konsisten. Istilah lintas fitur dapat dirujuk dari [cerita pengguna](../business/user-story.md) hingga glosarium tersedia.

## 1.2 Cakupan per modul

| Modul | Cakupan | Rujukan |
| --- | --- | --- |
| Identitas & Akses | Masuk, sesi Administrator, proteksi halaman, dan keluar | US-AUTH-001, AC-UMUM.01 |
| Data Master | Program Studi, Semester, Mata Kuliah, Mahasiswa, Dosen, dan impor Mahasiswa serta Dosen | US-MD-001–007 |
| Kelas | Pembuatan dan ringkasan kelas, peserta aktif, PJMK, dan Dosen Pengampu | US-KL-001–004 |
| Nilai | Input angka atau huruf, konversi angka, simpan perubahan sekaligus | US-OP-003 |
| Dokumen Operasional | Pratinjau, Print, dan unduhan DHK, DHUN, serta Formulir Nilai Terisi | US-OP-001, US-OP-002, US-OP-004 |
| Arsip | Unggah, pratinjau dan hapus per entri, status per jenis, rekap dan ekspor | US-AR-001–005 |
| Dasbor | Ringkasan operasional untuk semester aktif | US-DASH-001 |
| Operasi Sistem | Pemeriksaan dependensi dan reset stack uji lokal | Keputusan teknis, AC-UMUM.03 |

### 1.2.1 Batas cakupan

Fase ini mencakup pengembangan dan pengujian lokal. Publikasi, hosting, akses akun terpisah untuk dosen atau mahasiswa, dan alur verifikasi arsip merupakan cakupan lanjutan. Dosen dan mahasiswa berperan sebagai entitas akademik. Ketua Program Studi dapat menerima hasil ekspor melalui Administrator.

## 1.3 Alur kerja Administrator

```text
masuk → tinjau dasbor
kelola master → aktifkan semester → pilih semester aktif dan buat kelas
buka kelas → atur peserta, PJMK, dan pengampu
buka Input Nilai → edit baris → Simpan nilai → tinjau nilai tersimpan
buka DHK, DHUN, atau Formulir Nilai Terisi → pratinjau → Print atau Unduh Dokumen
pindai dokumen bertanda tangan → unggah DHK atau DHUN dari tab Arsip kelas
buka Arsip global → tinjau status → buka riwayat kelas atau ekspor rekap
keluar
```

## 1.4 Asumsi dan batasan

1. [Dokumen bisnis](../business/) menentukan perilaku fitur. [PRD](../requirements/PRD.md#4-non-functional-requirements) menjadi acuan target nonfungsional dan [template](../templates/) menjadi acuan bentuk dokumen dan impor.
2. Prototipe `dist/`, SQL awal `scripts/`, serta dokumen arsitektur lama memberi konteks. Skema, stack, dan kontrak dalam paket ini adalah rancangan implementasi yang akan diwujudkan.
3. Kolom **Nama Kelas** memenuhi maksud “kode kelas” pada AC-KL-004.01. Identitas teknis kelas memakai UUID yang stabil. Nama kelas menggunakan format yang ditetapkan AC-KL-001.01.
4. Siklus arsip memakai **Menunggu** dan **Sudah Unggah** per jenis, sesuai AC-AR-003.01–02. Keluaran cetak aktif dan hasil pindai historis punya siklus hidup masing-masing.
