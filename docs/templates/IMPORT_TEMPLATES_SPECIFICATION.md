# Spesifikasi Templat Impor Massal (Bulk Import) NEXT

Dokumen ini mendefinisikan struktur kolom, aturan validasi, serta contoh data untuk fitur impor massal Mahasiswa (BE-06/FE-07) dan Dosen (BE-08/FE-09).

---

## 1. Templat Impor Mahasiswa

- **Format Berkas:** `.xlsx` atau `.csv` (UTF-8).
- **Maksimal Ukuran Berkas:** 5 MB.
- **Nama Berkas Unduhan Templat:** `template-import-mahasiswa.xlsx` / `.csv`.

### Struktur Kolom

| No | Nama Kolom Header | Tipe Data | Wajib | Aturan Validasi | Contoh Nilai |
|:--:|---|---|:---:|---|---|
| 1 | `nim` | String | **Ya** | Unik global, alfanumerik, panjang 8–20 karakter, tidak boleh duplikat di DB maupun di dalam berkas. | `042111001` |
| 2 | `nama` | String | **Ya** | Minimal 2 karakter, maksimal 255 karakter, nama lengkap mahasiswa. | `drg. Sarah Amanda` |
| 3 | `kode_prodi` | String | **Ya** | Harus cocok dengan `kode` di tabel `program_studi` (misal: `PPDGS-KON`, `S2-MIKG`). | `PPDGS-KON` |
| 4 | `angkatan` | Integer | **Ya** | Tahun 4 digit (misal: 2024, 2025, 2026). Rentang valid: 2000 s/d tahun berjalan + 1. | `2026` |
| 5 | `status` | String | Tidak | Default: `aktif`. Pilihan: `aktif`, `cuti`, `lulus`, `mengundurkan_diri`. | `aktif` |
| 6 | `email` | String | Tidak | Format email valid jika diisi. | `sarah.amanda@mail.ac.id` |
| 7 | `no_telepon` | String | Tidak | Nomor telepon/HP, maksimal 25 karakter. | `081234567890` |

### Contoh Data CSV (`template-mahasiswa.csv`)

```csv
nim,nama,kode_prodi,angkatan,status,email,no_telepon
042111001,drg. Sarah Amanda,PPDGS-KON,2026,aktif,sarah.amanda@mail.ac.id,081234567890
042111002,drg. Budi Wicaksono,S2-MIKG,2026,aktif,budi.w@mail.ac.id,081298765432
042111003,drg. Citra Lestari,S3-DIKG,2025,aktif,citra.lestari@mail.ac.id,081311223344
```

### Logika Penanganan Impor (Sesuai AC-MD-005.01–05)
1. **Validasi Header:** Jika kolom wajib (`nim`, `nama`, `kode_prodi`, `angkatan`) tidak lengkap, tolak berkas secara keseluruhan.
2. **Penyimpanan Parsial:** Baris yang valid disimpan ke database.
3. **Pelaporan Baris Gagal:** Menampilkan jumlah baris berhasil dan gagal, lengkap dengan nomor baris dan deskripsi error (misal: `Baris 4: NIM 042111001 sudah terdaftar di sistem`).

---

## 2. Templat Impor Dosen

- **Format Berkas:** `.xlsx` atau `.csv` (UTF-8).
- **Maksimal Ukuran Berkas:** 5 MB.
- **Nama Berkas Unduhan Templat:** `template-import-dosen.xlsx` / `.csv`.

### Struktur Kolom

| No | Nama Kolom Header | Tipe Data | Wajib | Aturan Validasi | Contoh Nilai |
|:--:|---|---|:---:|---|---|
| 1 | `nidn_nip` | String | **Ya** | Unik global, angka/string 8–20 karakter, tidak boleh duplikat. | `0012057801` |
| 2 | `nama` | String | **Ya** | Minimal 2 karakter, maksimal 255 karakter, nama tanpa gelar atau nama lengkap. | `Ahmad Fauzi` |
| 3 | `gelar_depan` | String | Tidak | Gelar akademik depan jika ada. | `Prof. Dr. drg.` |
| 4 | `gelar_belakang` | String | Tidak | Gelar akademik belakang jika ada. | `Sp.KG(K)., Ph.D.` |
| 5 | `status_kepegawaian`| String | Tidak | Default: `PNS`. Pilihan: `PNS`, `non_PNS`, `kontrak`. | `PNS` |
| 6 | `bidang_keahlian` | String | Tidak | Bidang spesialisasi atau konsentrasi keilmuan. | `Konservasi Gigi Lanjut` |
| 7 | `email` | String | Tidak | Format email valid jika diisi. | `ahmad.fauzi@fkg.ac.id` |
| 8 | `no_telepon` | String | Tidak | Nomor kontak dosen. | `081122334455` |

### Contoh Data CSV (`template-dosen.csv`)

```csv
nidn_nip,nama,gelar_depan,gelar_belakang,status_kepegawaian,bidang_keahlian,email,no_telepon
0012057801,Ahmad Fauzi,Prof. Dr. drg.,Sp.KG(K).,PNS,Konservasi Gigi,ahmad.fauzi@fkg.ac.id,081122334455
0015088202,Maya Putri,drg.,Sp.Perio(K).,non_PNS,Periodonsia Klinis,maya.putri@fkg.ac.id,081133445566
0023017503,R. Aditya Wardhana,Dr. drg.,M.Kes.,PNS,Metodologi Riset,aditya.w@fkg.ac.id,081144556677
```

### Logika Penanganan Impor (Sesuai AC-MD-007.01–04)
1. **Validasi Header:** Kolom `nidn_nip` dan `nama` wajib ada.
2. **Pencegahan Duplikasi:** Jika `nidn_nip` sudah ada di database atau ganda di dalam berkas, baris tersebut ditandai gagal.
3. **Penyimpanan:** Baris yang valid disimpan, dan dialog rekapitulasi menampilkan hasil impor beserta baris yang gagal.
