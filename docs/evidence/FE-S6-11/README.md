# Bukti visual FE-S6-11

Tangkapan layar Chromium untuk [Arsip](../../../dist/screens/arsip.html) pada `/arsip/verifikasi`
dan [Arsip Kelas](../../../dist/screens/arsip-kelas.html) pada `/kelas/[kelasId]/arsip`. Gambar
diambil dari build produksi yang dilayani stack uji dengan data sintetis yang dibersihkan setelah
pengambilan gambar.

| Berkas | Isi |
| --- | --- |
| `arsip-global-1440.png` | Header, tiga kartu statistik, toolbar pencarian serta filter status, dan tabel rekap 1440 px |
| `arsip-global-900.png` | Susunan Arsip global dan tombol ekspor satu baris pada 900 px |
| `arsip-global-390.png` | Header bertumpuk, tiga kartu statistik, kontrol filter vertikal, dan tabel bergulir 390 px |
| `arsip-global-focus-390.png` | Fokus keyboard pada kolom pencarian Arsip global di 390 px |
| `arsip-global-empty-390.png` | Keadaan kosong terfilter dengan tombol **Hapus pencarian dan status** pada 390 px |
| `arsip-kelas-empty-1440.png` | Header, hero, tab Arsip Digital aktif, ringkasan 0/2, dan keadaan kosong kelas 1440 px |
| `arsip-kelas-empty-900.png` | Keadaan kosong Arsip kelas pada 900 px |
| `arsip-kelas-empty-390.png` | Header bertumpuk, hero, tab dapat digulir, dan keadaan kosong pada 390 px |
| `arsip-kelas-focus-390.png` | Fokus keyboard pada tombol **Unggah dokumen** di 390 px |
| `arsip-kelas-upload-dialog-1440.png` | Dialog **Unggah dokumen** dua kolom dengan pilihan jenis dokumen dan dropzone 1440 px |
| `arsip-kelas-upload-dialog-390.png` | Dialog **Unggah dokumen** bertumpuk pada 390 px |
| `arsip-kelas-1440.png` | Status DHK Sudah Unggah, kelengkapan 1/2, dan tabel riwayat setelah unggah 1440 px |
| `arsip-kelas-900.png` | Susunan Arsip kelas setelah unggah pada 900 px |
| `arsip-kelas-390.png` | Susunan Arsip kelas setelah unggah pada 390 px |
| `arsip-kelas-preview-1440.png` | Dialog pratinjau PDF di atas canvas pada 1440 px |
| `arsip-kelas-delete-390.png` | Dialog konfirmasi **Hapus dokumen dari riwayat?** pada 390 px |

## Pemeriksaan

- 1440, 900, dan 390 px: `document.documentElement.scrollWidth` sama dengan `clientWidth` pada
  `/arsip/verifikasi` maupun `/kelas/[kelasId]/arsip`; tabel lebar bergulir di dalam card.
- Arsip global mempertahankan satu layar `/arsip/verifikasi` yang read-only dengan tiga kartu
  ringkasan (**Total kelas**, **Lengkap**, **Belum lengkap**), pencarian kelas atau mata kuliah,
  filter semester, program studi, status arsip, tautan **Lihat riwayat** per kelas, dan
  **Ekspor rekap CSV** sesuai filter aktif.
- Tab **Arsip Digital** kelas memakai header, hero kelas dengan **Ubah informasi**, dan navigasi
  tab bersama dari FE-S6-08, dengan `aria-current="page"` pada tab aktif.
- Dialog **Unggah dokumen**, pratinjau PDF/gambar, dan konfirmasi **Hapus dokumen** beroperasi pada
  berkas yang dipilih, mendukung Escape, dan menjaga riwayat per kelas tetap terurut terbaru dulu.
- Perubahan fitur, filter, dan wiring diuji oleh Vitest (`summary-view.test.ts`,
  `export-handler.test.ts`, `archive-summary-*.test.*`, `class-archive-*.test.*`), stack
  integration tests, dan seluruh suite Playwright arsip serta navigasi.

## Selisih yang disengaja dari mockup

- Toolbar Arsip global mempertahankan tombol **Terapkan filter** serta tautan **Reset filter** /
  **Hapus pencarian dan status** pada form `GET`, alih-alih auto-submit per ketikan atau ubah
  dropdown, agar filter tetap stabil melalui URL dan bekerja tanpa JavaScript.
- Kartu **Total kelas** menyertakan keterangan singkat cakupan dan kartu kelengkapan kelas pada
  tab Arsip kelas tetap menampilkan label **Pembaruan terakhir** beserta stempel waktu Asia/Jakarta.
- Tombol dan input memakai tinggi minimum 36-44 px dan ukuran font input 16 px untuk standar
  aksesibilitas sentuh serta pencegahan zoom seluler, sehingga sedikit lebih tinggi daripada kontrol
  prototipe.

## Perintah verifikasi

```bash
bun run complete-check
bun --env-file=.env.test.local run test:stack test/stack/archive-workspace-snapshot.test.ts test/stack/archive-summary-export.test.ts test/stack/archive-summary-lifecycle.test.ts
PLAYWRIGHT_SERVER_MODE=production PLAYWRIGHT_CAPTURE_DIR=docs/evidence/FE-S6-11 \
  bun run test:e2e:test test/e2e/archive-layout.spec.ts test/e2e/archive-summary-workspace.spec.ts \
  test/e2e/archive-summary-wiring.spec.ts test/e2e/class-archive-upload-wiring.spec.ts \
  test/e2e/class-archive-preview-delete-wiring.spec.ts test/e2e/cross-feature-recovery.spec.ts \
  test/e2e/dashboard-class-shortcuts.spec.ts test/e2e/admin-navigation.spec.ts
```

Seluruh perintah lulus. Tangkapan layar dihasilkan oleh skrip Playwright di atas terhadap build
produksi.
