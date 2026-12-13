# Bukti visual FE-S6-09

Tangkapan layar Chromium untuk [Peserta Kelas](../../../dist/screens/peserta-kelas.html) pada
`/kelas/[kelasId]/mahasiswa` dan [Penugasan Dosen](../../../dist/screens/penugasan-dosen.html)
pada `/kelas/[kelasId]/dosen`. Gambar diambil dari build produksi yang dilayani stack uji
dengan data sintetis yang dibersihkan setelah pengambilan gambar.

| Berkas | Isi |
| --- | --- |
| `peserta-1440.png` | Header, hero, tab aktif, ringkasan peserta, toolbar, dan tabel 1440 px |
| `peserta-900.png` | Susunan peserta pada 900 px |
| `peserta-390.png` | Header bertumpuk, ringkasan, toolbar, dan tabel bergulir pada 390 px |
| `peserta-dialog-1440.png` | Dialog **Pilih mahasiswa** dengan saringan prodi dan angkatan 1440 px |
| `peserta-dialog-390.png` | Dialog **Pilih mahasiswa** pada 390 px |
| `peserta-dialog-empty-390.png` | Keadaan kosong dialog setelah saringan tanpa hasil |
| `peserta-search-empty-390.png` | Keadaan kosong tabel setelah pencarian tanpa hasil |
| `peserta-remove-dialog-390.png` | Konfirmasi **Hapus peserta dari kelas** pada 390 px |
| `peserta-empty-390.png` | Keadaan kosong setelah peserta terakhir dihapus |
| `peserta-focus-390.png` | Fokus keyboard pada kolom pencarian peserta |
| `dosen-1440.png` | Header, hero, tab aktif, notice, panel PJMK dan pengampu berdampingan 1440 px |
| `dosen-900.png` | Panel PJMK dan pengampu tetap dua kolom pada 900 px |
| `dosen-390.png` | Panel PJMK dan pengampu bertumpuk pada 390 px |
| `dosen-dialog-1440.png` | Dialog **Tambah Dosen Pengampu** 1440 px |
| `dosen-dialog-390.png` | Dialog **Tambah Dosen Pengampu** pada 390 px |
| `dosen-assigned-1440.png` | PJMK dan dua dosen pengampu tersimpan, ringkasan menampilkan 1 dan 2 dosen |
| `dosen-assigned-390.png` | Penugasan tersimpan pada 390 px |
| `dosen-focus-390.png` | Fokus keyboard pada tombol **Tambah pengampu** |

## Pemeriksaan

- 1440, 900, dan 390 px: `document.documentElement.scrollWidth` sama dengan `clientWidth` pada
  kedua tab, sehingga halaman tidak melebar. Tabel bergulir horizontal di dalam card.
- Kedua tab memakai header, hero kelas, dan navigasi tab bersama dari FE-S6-08. Tab aktif ditandai
  `aria-current="page"` dan setiap tautan membawa ID kelas.
- Toolbar peserta menyaring baris berdasarkan nama atau NIM tanpa memanggil server karena roster
  kelas dibaca lengkap. Keadaan kosong menyediakan tombol **Hapus pencarian**. **Muat ulang**
  membaca ulang halaman.
- Dialog peserta memuat saringan Program Studi dan Tahun Angkatan yang berlaku di server,
  tabel pilihan dengan kolom NIM, nama, prodi, dan angkatan, serta notice bantuan. Keadaan
  memuat, kosong, gagal, dan konflik peserta sudah terdaftar tetap berperilaku seperti sebelumnya.
- Penambahan dan penghapusan peserta diverifikasi oleh `class-roster.spec.ts`; saringan tanpa
  hasil, fokus, dan keadaan kosong diverifikasi oleh `class-roster-layout.spec.ts`.
- Panel PJMK dan Dosen Pengampu berdampingan pada 1440 dan 900 px, bertumpuk pada 390 px.
  Perubahan PJMK dan penambahan serta penghapusan pengampu tetap memakai Server Action yang sama
  dan diverifikasi oleh `class-lecturer-assignments.spec.ts` dan `class-lecturer-layout.spec.ts`.
- Fokus keyboard terlihat pada kolom pencarian, tombol pengampu, tab, dan dialog. Dialog
  mempertahankan fokus di dalamnya sampai ditutup.

## Selisih yang disengaja dari mockup

- Tabel peserta mockup memuat kolom Program studi, Angkatan, dan Status per baris. `RosterMember`
  hanya membawa NIM dan nama; prodi, angkatan, dan status adalah atribut mahasiswa di Data Master.
  Menambahkannya memerlukan perubahan kontrak roster kelas beserta spesifikasi API, di luar kartu
  frontend ini. Kolom yang tersedia tetap mengikuti gaya tabel mockup.
- Dialog peserta mockup memuat pencarian mahasiswa. `eligibleStudentFiltersSchema` hanya menerima
  halaman, batas, Program Studi, dan Tahun Angkatan; pencarian lintas halaman memerlukan perubahan
  kontrak pembacaan. Saringan yang tersedia dipertahankan dan diberi tombol **Terapkan filter**.
- Mockup memilih Tahun Angkatan dari daftar. Aplikasi belum memiliki daftar angkatan pada kontrak
  pembacaan, sehingga kontrol tetap berupa input angka dengan saringan eksplisit.
- Footer mockup menampilkan tombol **Simpan perubahan**. Itu artefak penyimpanan batch prototipe;
  aplikasi menyimpan setiap penambahan dan penghapusan peserta langsung melalui Server Action,
  sehingga footer menampilkan jumlah peserta.
- Ringkasan peserta memakai `x dari y mahasiswa` dengan `y` sebagai daya tampung Program Studi
  (`defaultCapacity`). Kelas tidak memiliki kapasitas sendiri dan roster tidak menegakkan batas
  kapasitas, jadi bilah kemajuan bersifat informasi. Bila kapasitas tidak tersedia, jumlah saja
  yang ditampilkan.
- Dialog pengampu memakai daftar checkbox yang dapat diakses, bukan `select multiple` mockup.
  Perilaku pemilihan beberapa dosen dan saringan departemen tetap sama.
- Tombol utama berukuran minimum 36–44 px dan input 16 px mengikuti standar proyek, sedangkan
  mockup memakai kontrol sekitar 33 px dan teks 11 px. Aksi header dan hero menjadi selebar kolom
  pada 390 px mengikuti pola FE-S6-08.

## Perintah verifikasi

```bash
bun run typecheck
bun run lint
bun run format:check
bun run test
bun run complete-check
bun run test:e2e:test test/e2e/class-roster.spec.ts
bun run test:e2e:test test/e2e/class-lecturer-assignments.spec.ts
PLAYWRIGHT_SERVER_MODE=production PLAYWRIGHT_CAPTURE_DIR=docs/evidence/FE-S6-09 \
  bun run test:e2e:test test/e2e/class-roster-layout.spec.ts test/e2e/class-lecturer-layout.spec.ts
```

Seluruh perintah lulus. Tangkapan layar di atas dihasilkan oleh perintah terakhir pada build
produksi.
