# Bukti visual FE-S6-10

Tangkapan layar Chromium untuk [DHK](../../../dist/screens/presensi-dhk.html) pada
`/kelas/[kelasId]/dhk`, [DHUN](../../../dist/screens/presensi-dhu.html) pada
`/kelas/[kelasId]/dhu`, dan [Nilai](../../../dist/screens/nilai.html) pada
`/kelas/[kelasId]/nilai`. Gambar diambil dari build produksi yang dilayani stack uji dengan data
sintetis yang dibersihkan setelah pengambilan gambar.

| Berkas | Isi |
| --- | --- |
| `dhk-1440.png` | Header, hero, tab aktif, toolbar ekspor, dan pratinjau DHK 1440 px |
| `dhk-900.png` | Toolbar dan pratinjau DHK pada 900 px |
| `dhk-390.png` | Header bertumpuk, toolbar dua kolom, dan pratinjau bergulir pada 390 px |
| `dhun-1440.png` | Header, hero, tab aktif, pilihan jenis ujian, format, Print, dan Unduh Dokumen 1440 px |
| `dhun-900.png` | Toolbar DHUN pada 900 px |
| `dhun-390.png` | Toolbar dua kolom dan pratinjau bergulir pada 390 px |
| `dhun-uts-390.png` | Pratinjau berganti ke UTS pada 390 px |
| `dhun-uts-after-class-save-1440.png` | UTS tetap dipilih setelah Tahun Angkatan kelas diubah ke 2030 |
| `nilai-1440.png` | Header, hero, tab aktif, pemilih metode, tabel nilai, dan pratinjau formulir 1440 px |
| `nilai-900.png` | Susunan Input Nilai pada 900 px |
| `nilai-390.png` | Tabel bergulir dan pratinjau formulir pada 390 px |
| `nilai-numeric-saved-1440.png` | Nilai angka tersimpan dan Formulir Nilai Terisi muncul |
| `nilai-letter-saved-1440.png` | Nilai huruf tersimpan tanpa nilai angka |

## Pemeriksaan

- 1440, 900, dan 390 px: `document.documentElement.scrollWidth` sama dengan `clientWidth` pada
  ketiga tab, sehingga halaman tidak melebar. Tabel dan dokumen bergulir di dalam card pratinjau.
- Ketiga tab memakai header, hero kelas, dan navigasi tab bersama dari FE-S6-08. Tab aktif ditandai
  `aria-current="page"` dan setiap tautan membawa ID kelas.
- Toolbar ekspor memakai label **Format ekspor** serta tombol **Print** dan **Unduh Dokumen** pada
  ketiga tab. DHUN menambahkan **Jenis ujian** dengan UAS dan UTS pada header pratinjau.
  Toolbar bertumpuk pada lebar sempit dan tombol menjadi selebar kolom.
- Pilihan jenis ujian DHUN disimpan pada URL sehingga penyegaran halaman setelah perubahan info
  kelas tetap memakai ujian yang dipilih. Kegagalan membaca opsi perubahan kelas tampil sebagai
  pesan di samping hero kelas tanpa menyembunyikan pratinjau dokumen.
- DHK memuat 16 pertemuan dalam dua kelompok kolom, rekapitulasi kehadiran, kolom tanda tangan
  peserta, dan tanda tangan Dosen PJMK. DHUN memuat presensi ujian, nilai angka/huruf, berita
  acara, serta tanda tangan PJMK dan pengampu.
- Input Nilai tetap menyimpan nilai angka dan huruf untuk kelas aktif. Nilai angka 85 tersimpan
  sebagai A dan nilai huruf B+ tersimpan tanpa membuat nilai angka. Pratinjau Formulir Nilai
  Terisi muncul setelah nilai pertama tersimpan.
- Pemuatan, kosong, dan gagal memakai komponen yang sama seperti tab dokumen lain. Keadaan kosong
  membedakan daftar peserta kosong dan belum ada nilai tersimpan.

## Selisih yang disengaja dari mockup

- Pratinjau DHK mempertahankan kolom **Total Hadir** dan **Persentase (%)** serta baris tanggal dan
  paraf karena AC-OP-001.03 meminta rekapitulasi kehadiran. Mockup hanya menampilkan 16 pertemuan
  dan kolom tanda tangan.
- Tabel DHUN mempertahankan kolom berita acara, PJMK, dan pengampu karena AC-OP-002.02 meminta
  keduanya. Mockup menampilkan satu baris tanda tangan.
- Tombol utama berukuran minimum 36–44 px dan input 16 px mengikuti standar proyek, sedangkan
  mockup memakai kontrol sekitar 33 px dan teks 11 px. Aksi header dan hero menjadi selebar kolom
  pada 390 px mengikuti pola FE-S6-08.
- Dokumen pratinjau memakai lebar minimum agar struktur kolom dokumen tetap terbaca; pada layar
  sempit dokumen bergulir horizontal di dalam card, bukan mengecilkan seluruh tabel.

## Perintah verifikasi

```bash
bun run typecheck
bun run lint
bun run format:check
bun run test
bun run complete-check
PLAYWRIGHT_SERVER_MODE=production PLAYWRIGHT_CAPTURE_DIR=docs/evidence/FE-S6-10 \
  bun --env-file=.env.test.local run test:e2e test/e2e/document-tabs-layout.spec.ts
```

Seluruh perintah lulus. Tangkapan layar di atas dihasilkan oleh perintah terakhir pada build
produksi. Skenario perilaku DHK, DHUN, dan Input Nilai tetap dijalankan oleh
`dhk-preview.spec.ts`, `dhun-preview.spec.ts`, `class-grades.spec.ts`, dan
`filled-grade-form-preview.spec.ts`; seluruhnya lulus pada putaran verifikasi yang sama.
