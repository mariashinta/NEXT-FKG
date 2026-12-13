# Bukti verifikasi lintas layar FE-S6-12

Verifikasi menyeluruh seluruh rute Sprint 6 setelah penggabungan kartu **FE-S6-01** sampai **FE-S6-11**
terhadap prototipe `dist` pada lebar **1440**, **900**, dan **390 px** di build produksi yang dilayani
stack uji.

## Temuan dan perbaikan lintas layar (FE-S6-12)

1. **Konsistensi kontras WCAG AA (`>= 4.5:1`) lintas layar:**
   - Memperbarui token `--muted: #58687a`, `--green: #1b6b4b`, `--orange: #8a5512`, dan `--red: #a53b45`
     di `src/app/globals.css`, serta memindahkan placeholder input ke `placeholder:text-muted`. Token
     `--blue: #3478a8` dipertahankan untuk fokus input; eyebrow dan badge tertentu memakai `#2f6d99`
     sebagai warna teks agar konsisten dengan `master-data-patterns.tsx` (FE-S6-05).
   - Menyelaraskan warna header tabel dan badge `Menunggu` / `Kosong` / `Tidak aktif` yang masih
     hardcoded abu-abu muda pada `dashboard-classes-card.tsx`, `grade-sheet-row.tsx`, dan
     `class-detail-hero.tsx` ke `#506174` (`>= 5.6:1`).
   - Menandai pemisah breadcrumb dekoratif `/` pada `admin-breadcrumb.tsx` dengan `aria-hidden="true"`.
2. **Konsistensi indikator fokus keyboard (`focus-visible`):**
   - Menambahkan cincin fokus `focus-visible:outline-2` pada tautan tab `Navigasi detail kelas`
     (`class-detail-tabs.tsx`, memakai `outline-offset-[-2px]` agar tidak terpotong `overflow-x-auto`),
     tautan merek sidebar dan login (`admin-brand.tsx`, `login/page.tsx`), tombol dialog peserta dan
     penugasan dosen (`student-enrollment-content.tsx`, `student-enrollment-dialog.tsx`,
     `lecturer-assignment-dialog.tsx`), tombol **Buka tab** (`dashboard-class-shortcut-form.tsx`), serta
     aksi pemulihan tab dokumen (`document-screen-parts.tsx`).
3. **Penyelarasan header Dasbor dengan `dist` dan halaman lain:**
   - Menyelaraskan `DashboardHeader` (`dashboard-screen.tsx`) ke ukuran eyebrow `9px`, heading responsif
     `23px` di layar sempit dan `30px` di `nav` (`>= 761 px`), serta breakpoint `nav:flex-row`.

## Matriks pembandingan visual dan pengecualian

| Rute produksi | Rujukan `dist` | Bukti visual | Status & catatan pengecualian |
| --- | --- | --- | --- |
| `/` | Pengalihan / entri | Diuji di `cross-screen-verification.spec.ts` | Menampilkan tautan **Buka NEXT FKG** ke `/login` |
| `/login` | `dist/screens/login.html` | [FE-S6-02](../FE-S6-02/README.md) | Tanpa toggle lihat sandi & catatan demo |
| Shell & navigasi admin | `dist/index.html` | [FE-S6-01](../FE-S6-01/README.md) | Label rute produksi; tanpa menu Pengaturan & notifikasi |
| `/dashboard` | `dist/index.html` | `dashboard-{1440,900,390}.png`, [FE-S6-03](../FE-S6-03/README.md), [FE-S6-04](../FE-S6-04/README.md) | Judul tetap **Dasbor**; kolom status arsip ringkas |
| `/master-data/program-studi` | `dist/screens/program-studi.html` | [FE-S6-05](../FE-S6-05/README.md) | Tanpa kolom Status (tidak ada pada model data) |
| `/master-data/tahun-ajaran` | `dist/screens/semester.html` | [FE-S6-05](../FE-S6-05/README.md) | Tanpa kolom tanggal Mulai/Selesai |
| `/master-data/mata-kuliah` | `dist/screens/mata-kuliah.html` | [FE-S6-05](../FE-S6-05/README.md) | Tanpa kolom Status; pencarian via tombol **Cari** |
| `/master-data/mahasiswa` | `dist/screens/mahasiswa.html` | `mahasiswa-{1440,900,390}.png`, [FE-S6-06](../FE-S6-06/) | 16 gambar di `FE-S6-06`; tanpa catatan terpisah sebelumnya |
| `/master-data/mahasiswa/impor` | `dist/screens/impor-mahasiswa.html` | [FE-S6-07](../FE-S6-07/) | 24 gambar di `FE-S6-07`; validasi dan pratinjau server |
| `/master-data/dosen` | `dist/screens/dosen.html` | `dosen-{1440,900,390}.png`, [FE-S6-06](../FE-S6-06/) | 16 gambar di `FE-S6-06`; dialog & filter departemen |
| `/master-data/dosen/impor` | `dist/screens/impor-dosen.html` | [FE-S6-07](../FE-S6-07/) | 24 gambar di `FE-S6-07`; validasi dan pratinjau server |
| `/kelas` | `dist/screens/kelas.html` | [FE-S6-08](../FE-S6-08/README.md) | Filter semester & prodi memakai **Terapkan filter** |
| `/kelas/[kelasId]` | `dist/screens/kelas-detail.html` | `kelas-tab-focus-1440.png`, [FE-S6-08](../FE-S6-08/README.md) | Status arsip membaca riwayat kelas nyata |
| `/kelas/[kelasId]/mahasiswa` | `dist/screens/peserta-kelas.html` | [FE-S6-09](../FE-S6-09/README.md) | Simpan langsung per aksi, tanpa tombol simpan footer |
| `/kelas/[kelasId]/dosen` | `dist/screens/penugasan-dosen.html` | [FE-S6-09](../FE-S6-09/README.md) | Dialog checkbox aksesibel, bukan `select multiple` |
| `/kelas/[kelasId]/dhk` | `dist/screens/presensi-dhk.html` | [FE-S6-10](../FE-S6-10/README.md) | Mempertahankan Total Hadir & Persentase (%) |
| `/kelas/[kelasId]/dhu` | `dist/screens/presensi-dhu.html` | [FE-S6-10](../FE-S6-10/README.md) | Mempertahankan berita acara, PJMK, dan pengampu |
| `/kelas/[kelasId]/nilai` | `dist/screens/nilai.html` | [FE-S6-10](../FE-S6-10/README.md) | Formulir Nilai Terisi tampil di bawah tabel input |
| `/kelas/[kelasId]/arsip` | `dist/screens/arsip-kelas.html` | [FE-S6-11](../FE-S6-11/README.md) | Mempertahankan stempel waktu **Pembaruan terakhir** |
| `/arsip/verifikasi` | `dist/screens/arsip.html` | [FE-S6-11](../FE-S6-11/README.md) | Menyatukan `rekap-arsip.html` & `verifikasi-arsip.html` |
| `/operasional/formulir-nilai` | — | Diuji di `cross-screen-verification.spec.ts` | Mengalihkan admin terautentikasi ke `/kelas` |
| — (ditunda) | `dist/screens/pengaturan.html` | — | Ditunda sesuai [sprint-6.md](../../task-breakdown/sprint-6.md) |

## Berkas bukti pada FE-S6-12

| Berkas | Isi |
| --- | --- |
| `dashboard-1440.png`, `dashboard-900.png`, `dashboard-390.png` | Dasbor setelah penyelarasan header dan kontras WCAG AA |
| `mahasiswa-1440.png`, `mahasiswa-900.png`, `mahasiswa-390.png` | Daftar Mahasiswa pada 1440, 900, dan 390 px |
| `dosen-1440.png`, `dosen-900.png`, `dosen-390.png` | Daftar Dosen pada 1440, 900, dan 390 px |
| `kelas-tab-focus-1440.png` | Cincin fokus keyboard pada tab detail kelas dan badge hero kontras tinggi |

## Perintah verifikasi

```bash
bun run complete-check
PLAYWRIGHT_SERVER_MODE=production PLAYWRIGHT_CAPTURE_DIR=docs/evidence/FE-S6-12 \
  bun --env-file=.env.test.local run test:e2e -- test/e2e/cross-screen-verification.spec.ts
PLAYWRIGHT_SERVER_MODE=production bun --env-file=.env.test.local run test:e2e
```
