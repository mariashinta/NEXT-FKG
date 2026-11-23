# Spesifikasi Templat Impor Massal (Bulk Import) NEXT

Dokumen ini mendefinisikan struktur kolom, aturan validasi, serta contoh data untuk fitur impor massal Mahasiswa (BE-06/FE-07) dan Dosen (BE-08/FE-09).

CSV menggunakan UTF-8. XLSX membaca lembar pertama. Berkas dibatasi hingga 5 MB, 10.000 baris data, dan 64 kolom; isi XLSX setelah dekompresi maksimal 25.000.000 byte dan 256 entri ZIP. Templat XLSX memformat kolom NIM/NIP sebagai teks agar nol awal tetap tersimpan.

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
- **Ketentuan Data Dosen:** Data dosen disederhanakan hanya mencakup **NIP**, **Nama**, dan **Departemen**.

### Struktur Kolom

| No | Nama Kolom Header | Tipe Data | Wajib | Aturan Validasi | Contoh Nilai |
|:--:|---|---|:---:|---|---|
| 1 | `nip` | String | **Ya** | Unik global, alfanumerik 8–30 karakter, tidak boleh duplikat di DB maupun di dalam berkas. | `197805122003121002` |
| 2 | `nama` | String | **Ya** | Minimal 2 karakter, maksimal 255 karakter, nama lengkap dosen beserta gelar. | `Prof. Dr. drg. Ahmad Fauzi Sp.KG(K).` |
| 3 | `departemen` | String | **Ya** | Nama departemen atau bagian di lingkungan FKG. | `Konservasi Gigi` |

### Contoh Data CSV (`template-dosen.csv`)

```csv
nip,nama,departemen
197805122003121002,Prof. Dr. drg. Ahmad Fauzi Sp.KG(K).,Konservasi Gigi
198208152008122001,drg. Maya Putri Sp.Perio(K).,Periodonsia
197501232005011003,Dr. drg. R. Aditya Wardhana M.Kes.,Ilmu Kesehatan Gigi Masyarakat
```

### Logika Penanganan Impor (Sesuai AC-MD-007.01–04)
1. **Validasi Header:** Kolom `nip`, `nama`, dan `departemen` wajib ada pada header berkas.
2. **Pencegahan Duplikasi:** Jika `nip` sudah ada di database atau ganda di dalam berkas, baris tersebut ditandai gagal.
3. **Penyimpanan:** Baris yang valid disimpan langsung ke database (status otomatis aktif), dan dialog rekapitulasi menampilkan hasil impor beserta rincian baris yang gagal.
