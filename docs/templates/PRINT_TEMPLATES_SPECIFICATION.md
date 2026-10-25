# Spesifikasi Tata Letak Dokumen Cetak & Ekspor NEXT

Dokumen ini menjelaskan spesifikasi tata letak, kop surat, dan struktur tabel untuk dokumen operasional akademik siap cetak dan ekspor:
1. **Daftar Hadir Kuliah (DHK)** — BE-13 / FE-14
2. **Daftar Hadir Ujian dan Nilai (DHUN)** — BE-14 / FE-15
3. **Formulir & Rekapitulasi Nilai Terisi** — BE-16 / FE-17

---

## 1. Format Ekspor & Orientasi Dokumen

Sistem menyediakan opsi unduhan langsung dalam format **PDF** dan **Excel (.xlsx)**:

| Dokumen | Orientasi Utama | Pilihan Format Ekspor | Keterangan Tata Letak |
|---|---|---|---|
| **DHK** | Landscape (16 pertemuan) | PDF & Excel (.xlsx) | Standar admin FKG (16 pertemuan kuliah dengan rekapitulasi kehadiran) |
| **DHUN** | Portrait / Landscape | PDF & Excel (.xlsx) | Dokumen terpadu memuat presensi ujian dan nilai akhir mahasiswa |
| **Form Nilai** | Portrait | PDF & Excel (.xlsx) | Daftar nilai terisi; nilai angka dan huruf ditampilkan sesuai metode input, dengan — bila angka tidak tersedia untuk nilai huruf yang diinput langsung |

*Catatan: Pilihan ukuran kertas manual ditiadakan pada antarmuka pengguna demi keseragaman format administratif. Pada layar sempit, susun header pratinjau dan kontrolnya secara vertikal.*

Pada tab DHK, DHUN, dan Input Nilai, pratinjau dokumen langsung tampil mengikuti kelas yang sedang dibuka. Letakkan judul **Pratinjau [nama dokumen]** dan keterangan konteks kelas di sisi kiri header kartu; sejajarkan kontrol format ekspor, tombol **Print**, dan **Unduh Dokumen** di sisi kanan. DHUN juga menampilkan pilihan jenis ujian di area kontrol yang sama. Tombol **Print** membuka dialog cetak; tombol **Unduh Dokumen** memakai format terpilih. Kontrol ekspor, navigasi, dan elemen aplikasi disembunyikan pada hasil cetak sehingga hanya isi dokumen yang dicetak. Formulir Nilai Terisi tetap berada langsung di tab **Input Nilai**, tanpa tombol pembuka atau halaman terpisah.

---

## 2. Header / Kop Dokumen

Setiap dokumen cetak dan ekspor memuat kop resmi:
```text
========================================================================================
                      FAKULTAS KEDOKTERAN GIGI — PROGRAM PASCASARJANA & SPESIALIS
                                  SISTEM INFORMASI OPERASIONAL AKADEMIK
========================================================================================
DOKUMEN: [DAFTAR HADIR KULIAH / DAFTAR HADIR UJIAN DAN NILAI / FORMULIR REKAPITULASI NILAI]
Semester: [Ganjil/Genap 2026/2027] | Program Studi: [Nama Prodi]
Mata Kuliah: [Kode MK] - [Nama Mata Kuliah] | Nama Kelas & Angkatan: [Jenjang - Kode Prodi - Tahun Angkatan]
Dosen PJMK: [Nama & Departemen Dosen] | Pengampu: [Nama Pengampu 1, Nama Pengampu 2, ...]
========================================================================================
```

Nama kelas dan angkatan pada dokumen mengikuti format yang sama dengan Manajemen Kelas, misalnya `S2 - MIKG - 2026`. Jika kode prodi pada data master sudah diawali jenjang yang sama, awalan itu tidak diulang dalam nama.

---

## 3. Struktur Dokumen per Jenis

### 3.1. Daftar Hadir Kuliah (DHK)
- **Orientasi Rekomendasi:** Landscape (16 pertemuan).
- **Struktur Kolom Tabel:**
  1. `No`
  2. `NIM`
  3. `Nama Mahasiswa`
  4. Kolom `Pertemuan 1 s/d 16` (untuk paraf/tanda tangan kehadiran per tatap muka)
  5. Kolom `Total Hadir`
  6. Kolom `Persentase (%)`
- **Bagian Bawah (Footer & Blok Tanda Tangan):**
  - Baris tanggal pelaksanaan tiap pertemuan dan paraf dosen pengampu di bawah tiap kolom pertemuan.
  - Blok tanda tangan di kanan bawah:
    ```text
    Mengetahui / Mengesahkan,
    Dosen PJMK,
    
    ( .................................................. )
    NIP: ...............................................
    ```

### 3.2. Daftar Hadir Ujian dan Nilai (DHUN)
- **Orientasi Rekomendasi:** Portrait / Landscape.
- **Tujuan Dokumen:** Menggabungkan bukti presensi ujian akhir dan evaluasi nilai ke dalam satu berkas resmi.
- **Struktur Kolom Tabel:**
  1. `No`
  2. `NIM`
  3. `Nama Mahasiswa`
  4. `Tanda Tangan Mahasiswa (Ujian)`
  5. `Nilai Angka (0–100)`; tampilkan `—` bila nilai diinput langsung sebagai huruf
  6. `Nilai Huruf (A/B+/B/C+/C/D/E)`
  7. `Catatan / Keterangan`
- **Bagian Bawah (Footer & Blok Tanda Tangan):**
  - Ringkasan Berita Acara Singkat: Tanggal Ujian, Ruang Ujian, Jumlah Peserta Terdaftar, Jumlah Hadir, Jumlah Tidak Hadir.
  - Blok tanda tangan Dosen PJMK dan Dosen Pengampu (Dosen Pengampu bertindak sebagai Dosen Penguji).
    ```text
    Dosen Pengampu / Penguji,                     Dosen PJMK,

    ( ............................. )             ( ............................. )
    NIP: ..........................               NIP: ..........................
    ```

### 3.3. Formulir Nilai Terisi
- **Orientasi Rekomendasi:** Portrait.
- **Karakteristik:** Menampilkan daftar nilai yang sudah terisi lengkap (pilihan formulir kosong dan dokumen gabungan telah dihapus).
- **Struktur Kolom Tabel:**
  1. `No`
  2. `NIM`
  3. `Nama Mahasiswa`
  4. `Nilai Angka (0–100)`; tampilkan `—` bila nilai diinput langsung sebagai huruf
  5. `Nilai Huruf (A/B+/B/C+/C/D/E)`
  6. `Status Kelulusan / Catatan`
- **Rentang Konversi Nilai Acuan (dicantumkan di catatan kaki dokumen):**
  `A ≥ 85 | B+ ≥ 75 | B ≥ 65 | C+ ≥ 55 | C ≥ 45 | D ≥ 35 | E < 35`
- **Blok Tanda Tangan:**
  - Dosen PJMK dan Dosen Pengampu bersangkutan.

---

## 4. Penanganan Khusus Sistem (Sesuai Acceptance Criteria)
- **Kelas Tanpa Peserta (AC-OP-001.04 & AC-OP-002.04):** Sistem menampilkan notifikasi bahwa kelas belum memiliki peserta dan **tidak** menghasilkan berkas kosong yang menyesatkan.
- **Format Penamaan Berkas Hasil Unduh:**
  - DHK: `DHK_[KodeKelas]_[NamaMK]_[Semester].pdf` atau `.xlsx`
  - DHUN: `DHUN_[KodeKelas]_[NamaMK]_[Semester].pdf` atau `.xlsx`
  - Nilai: `NILAI_[KodeKelas]_[NamaMK]_[Semester].pdf` atau `.xlsx`
