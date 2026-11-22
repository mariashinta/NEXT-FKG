## 8. Pengujian

### 8.1 Perilaku dan bukti kegagalan

**Gunakan TDD untuk perubahan perilaku dan buktikan setiap tes baru gagal ketika perilaku yang dijaganya dirusak.**

Alasan: tes membuktikan kontrak, bukan sekadar keberadaan implementasi.

Mulai dengan kegagalan karena perilaku belum tersedia, buat lulus, lalu refactor. Setelah hijau, rusak implementasi secara sementara, jalankan tes terkait, pastikan gagal karena alasan yang dimaksud, lalu pulihkan dan jalankan kembali. Catat bukti pada PR. Untuk bug, periksa dahulu tes perilaku yang seharusnya menangkapnya; perbaiki tes tersebut sebelum menambah tes baru. Tes regresi baru harus gagal pada implementasi sebelum perbaikan. Dokumentasi diverifikasi melalui isi dan tautan.

```diff
- it("rejects invalid grades", () => {
-   expect(true).toBe(true);
- });
+ it("AC-OP-003.04 rejects an out-of-range numeric grade", async () => {
+   const result = await grades.saveGradeEdits(actor, classId, invalidEdits);
+   expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
+ });
```

ID AC pada contoh harus diganti dengan ID nyata dari kartu yang dikerjakan bila berbeda. Tes tetap mengeksekusi operasi dan kondisi yang diklaim judulnya.

### 8.2 Batas tes dan isolasi

**Uji satu perilaku pada batas terkuat yang dapat mengamatinya dengan pola Arrange, Act, Assert.**

Alasan: tes tetap stabil ketika struktur internal berubah.

Unit test service memakai repository memori deterministik. Adapter memori adalah implementasi port untuk unit test, bukan bukti persistensi. Mock hanya pada batas eksternal seperti jaringan, waktu, dan layanan pihak ketiga; jangan mock unit yang diuji atau modul proyek. **(enforced)** oxlint melarang module mocking melalui aturan anti-slop. Reviewer tetap memeriksa kualitas fixture dan batas mock.

Vitest menemukan `src/**/*.test.{ts,tsx}` dan `test/{unit,integration}/**/*.test.ts`. Tes komponen boleh memakai environment jsdom per berkas. Integrasi PostgreSQL, Auth, dan S3 memakai stack uji terpisah. Satu kontrak memiliki satu tes pemilik; tambah lapisan tes hanya untuk kegagalan yang tidak dapat dicapai pemilik itu. Perluas kasus tabel/fixture sebelum menduplikasi tes. Beberapa assertion boleh digunakan untuk satu perilaku. Jangan menambah export, flag, atau wrapper produksi yang hanya dipakai tes.

```diff
- vi.mock("./service", () => ({ saveGradeEdits: () => expected }));
- expect(saveGradeEdits()).toEqual(expected);
+ const service = createGradesService(new MemoryGradesRepository());
+ const result = await service.getGradeSheet(actor, classId);
+ expect(result).toMatchObject({ ok: true, data: { classId } });
```

### 8.3 Pola tes yang ditolak

**Tolak tes yang tidak menjaga perilaku atau kontrak yang dapat diamati.**

Alasan: tes tanpa daya deteksi menambah biaya pemeliharaan tanpa melindungi pengguna.

Reviewer memeriksa pola berikut pada tes yang berubah:

1. Tidak memiliki assertion, termasuk assertion dalam cabang yang tidak wajib dijalankan.
2. Membandingkan nilai dengan dirinya sendiri atau salinannya.
3. Membandingkan fixture, inventaris, manifest, atau daftar export dengan sumber salinannya.
4. Mencari teks sumber, import, atau string persis tanpa menjaga kontrak publik.
5. Menguji predikat privat atau bentuk panggilan yang sudah dijaga tes batas.
6. Mengulangi tes kontrak yang sama, termasuk snapshot struktur internal yang hanya merekam perubahan.
7. Menyalin pengujian helper bersama ke modul lain.
8. Mempertahankan export, global, atau wrapper yang hanya diperlukan tes.
9. Menguji kode produksi yang tidak pernah dipakai selain oleh tes.
10. Menghitung hasil harapan dengan helper atau renderer yang sedang diuji.
11. Mock mengimplementasikan perilaku yang diklaim tes, atau satu mock menyamar sebagai beberapa API berbeda.
12. Fixture menyediakan hasil yang seharusnya diproduksi implementasi, atau assertion memeriksa penyimpanan yang tidak ditulis jalur tersebut.
13. Mengulang flag kapabilitas tanpa menjalankan perilaku yang dijanjikannya.
14. Tes negatif lulus akibat guard lain yang tidak terkait.
15. Judul atau fixture menjanjikan cakupan yang tidak benar-benar dijalankan.

Pengecualian harus dijelaskan pada PR dan hanya berlaku bila tes adalah penjaga tunggal kontrak API publik, protokol, konfigurasi, migrasi, penyimpanan, keamanan, default, atau rilis. Memperbarui snapshot saja bukan bukti perilaku tetap benar.

```diff
- expect(rendered).toEqual(renderTemplate(input));
+ expect(await downloadResponse.text()).toContain("nim,nama,kode_prodi");
```

Assertion header CSV di atas menjaga kontrak berkas yang dipakai pengguna, bukan teks sumber. Daftar pola diadaptasi dari test-audit OpenClaw, MIT, Copyright (c) 2026 OpenClaw Foundation.

### 8.4 Cakupan kartu dan pengujian browser

**Buktikan AC yang diselesaikan, kegagalan milik service, dan wiring fitur melalui skenario yang sesuai risikonya.**

Alasan: keberhasilan unit test tidak membuktikan alur pengguna atau integrasi layanan.

Nama tes yang membuktikan AC mencantumkan ID nyata, misalnya `AC-MD-001.01`. Target coverage logika bisnis minimal 80% adalah target manual sampai pengukuran tersedia, bukan klaim hasil suite saat ini. Wiring fitur kompleks mencakup beberapa langkah, bentuk data realistis, dan jalur gagal, kosong, atau penolakan akses yang diminta kartu. Tes stub tidak membuktikan Auth, RLS, transaksi, pemulihan Arsip, atau penyimpanan objek sungguhan.

**(enforced)** Konfigurasi Playwright membatasi worker 1 sampai 2, Chromium headless lokal, mengecualikan `@heavy` secara default, serta menyimpan trace/video saat gagal. Runner menggunakan kembali server yang tersedia dan menghentikan proses yang dimulainya. CI menjalankan suite browser pada PR dengan konfigurasi tiga browser; build gate juga menjalankan suite penuh yang menyertakan `@heavy`. Jalankan spesifikasi terdampak saat iterasi dan gate browser sebelum handoff; jangan meninggalkan `only`, `skip`, atau tes belum selesai dalam diff pekerjaan selesai.

```diff
- test.skip("AC-AUTH-001.04 logout", async () => {});
+ test("AC-AUTH-001.04 requires login after logout", async ({ page }) => {
+   await signInAsAdministrator(page);
+   await page.getByRole("button", { name: "Keluar" }).click();
+   await page.goto("/dashboard");
+   await expect(page).toHaveURL(/\/login$/);
+ });
```
