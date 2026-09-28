# Spesifikasi Tata Letak Dokumen Cetak (Print Templates) NEXT

Dokumen ini menjelaskan spesifikasi tata letak, dimensi kertas, kop surat, dan struktur tabel untuk dokumen operasional akademik siap cetak:
1. **Daftar Hadir Kuliah (DHK)** — BE-13 / FE-14
2. **Daftar Hadir Ujian (DHU)** — BE-14 / FE-15
3. **Formulir & Rekapitulasi Nilai** — BE-16 / FE-17

---

## 1. Standar Dimensi Kertas & Margin

Sistem harus mendukung 2 ukuran kertas standar Indonesia:

| Ukuran Kertas | Lebar × Tinggi (mm) | Orientasi Utama | Margin Standar |
|---|---|---|---|
| **A4** | 210 × 297 mm | Landscape (DHK 16 pertemuan) / Portrait (DHU & Form Nilai) | Atas: 15mm, Bawah: 15mm, Kiri: 15mm, Kanan: 15mm |
| **F4 / Folio** | 215 × 330 mm | Landscape (DHK 16 pertemuan) / Portrait (DHU & Form Nilai) | Atas: 15mm, Bawah: 15mm, Kiri: 15mm, Kanan: 15mm |

---

## 2. Header / Kop Dokumen

Setiap dokumen cetak memuat kop resmi:
```text
========================================================================================
                      FAKULTAS KEDOKTERAN GIGI — PROGRAM PASCASARJANA & SPESIALIS
                                  SISTEM INFORMASI OPERASIONAL AKADEMIK
========================================================================================
DOKUMEN: [DAFTAR HADIR KULIAH / DAFTAR HADIR UJIAN / FORMULIR PENILAIAN]
Semester: [Ganjil/Genap 2026/2027] | Program Studi: [Nama Prodi]
Mata Kuliah: [Kode MK] - [Nama Mata Kuliah] ([X] SKS) | Kelas: [Nama Kelas]
Dosen PJMK: [Nama & Gelar Dosen] | Pengampu: [Nama Pengampu 1, Nama Pengampu 2, ...]
========================================================================================
```

---

## 3. Struktur Dokumen per Jenis

### 3.1. Daftar Hadir Kuliah (DHK)
- **Orientasi Rekomendasi:** Landscape (agar 16 pertemuan muat dalam 1 lembar lebar).
- **Struktur Kolom Tabel:**
  1. `No` (Lebar kecil: ~8mm)
  2. `NIM` (~25mm)
  3. `Nama Mahasiswa` (~50mm)
  4. Kolom `Pertemuan 1 s/d 16` (masing-masing ~8–10mm untuk paraf/tanda tangan mahasiswa)
  5. Kolom `Total Hadir` (~15mm)
  6. Kolom `Persentase` (~15mm)
- **Bagian Bawah (Footer & Blok Tanda Tangan):**
  - Baris tanggal pelaksanaan tiap pertemuan dan paraf dosen pengampu di bawah tiap kolom pertemuan.
  - Blok tanda tangan di kanan bawah:
    ```text
    Mengetahui / Mengesahkan,
    Dosen PJMK,
    
    ( .................................................. )
    NIP/NIDN: ..........................................
    ```

### 3.2. Daftar Hadir Ujian (DHU)
- **Orientasi Rekomendasi:** Portrait.
- **Struktur Kolom Tabel:**
  1. `No` (~10mm)
  2. `NIM` (~30mm)
  3. `Nama Mahasiswa` (~70mm)
  4. `Nomor Kursi / Ruang` (~25mm)
  5. `Tanda Tangan Mahasiswa` (~35mm)
  6. `Catatan / Keterangan` (~20mm)
- **Bagian Bawah (Footer & Blok Tanda Tangan):**
  - Kolom berita acara singkat: Waktu Ujian, Ruang Ujian, Jumlah Peserta Terdaftar, Jumlah Hadir, Jumlah Tidak Hadir.
  - Tanda tangan Pengawas Ujian / Dosen Penguji.

### 3.3. Formulir & Rekapitulasi Nilai
- **Orientasi Rekomendasi:** Portrait.
- **Pilihan Mode Ekspor:**
  - **Formulir Kosong:** Untuk diisi manual oleh dosen penilai (kolom nilai angka & huruf kosong).
  - **Formulir Terisi:** Berisi nilai yang sudah diinput oleh Admin ke sistem.
  - **Formulir Gabungan DHU + Nilai:** Mencakup presensi ujian dan nilai dalam satu berkas terpadu.
- **Struktur Kolom Tabel:**
  1. `No` (~10mm)
  2. `NIM` (~30mm)
  3. `Nama Mahasiswa` (~70mm)
  4. `Nilai Angka (0–100)` (~25mm)
  5. `Nilai Huruf (A/B+/B/C+/C/D/E)` (~25mm)
  6. `Tanda Tangan Dosen Penguji` (~30mm)
- **Rentang Konversi Nilai Acuan (dicantumkan di catatan kaki dokumen):**
  `A ≥ 85 | B+ ≥ 75 | B ≥ 65 | C+ ≥ 55 | C ≥ 45 | D ≥ 35 | E < 35`
- **Blok Tanda Tangan:**
  - Dosen PJMK dan Dosen Penguji bersangkutan.

---

## 4. Penanganan Khusus Sistem (Sesuai Acceptance Criteria)
- **Kelas Tanpa Peserta (AC-OP-001.04 & AC-OP-002.04):** Sistem menampilkan notifikasi bahwa kelas belum memiliki peserta dan **tidak** menghasilkan berkas kosong yang menyesatkan.
- **Format Penamaan Berkas Hasil Unduh:**
  - DHK: `DHK_[KodeKelas]_[NamaMK]_[Semester].pdf`
  - DHU: `DHU_[KodeKelas]_[NamaMK]_[Semester].pdf`
  - Nilai: `NILAI_[KodeKelas]_[NamaMK]_[Semester].pdf`
