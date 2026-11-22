## 4. Ukuran dan kompleksitas

### 4.1 Batas berkas

**Batasi berkas sumber aplikasi dan tes sampai 300 baris; mulai pecah sekitar 250 baris menurut tanggung jawab.**

Alasan: satu berkas dapat dibaca dan direview sebagai satu unit yang utuh.

Hitung seluruh baris berkas. Kode hasil generator, lockfile, vendor, dan dokumentasi dikecualikan. Ekstrak bagian kohesif ke folder saudara dalam modul yang sama; pertahankan entry point tipis. Jangan memindahkan fungsi tak berhubungan ke `utils` hanya untuk memenuhi angka. Batas baris diperiksa manual; belum ada gate otomatis. Tidak ada batas baris fungsi tambahan.

```diff
- // archive/service.ts: 340 baris, unggah, pratinjau, rekonsiliasi.
+ // archive/service.ts: merakit kontrak publik.
+ // archive/upload/service.ts: alur unggah.
+ // archive/preview/service.ts: pembacaan privat.
+ // archive/reconciliation/service.ts: pemulihan operasi.
```

### 4.2 Kompleksitas fungsi

**Pertahankan kompleksitas siklomatik setiap fungsi maksimal 10 dan pecah fungsi yang melampauinya tanpa menonaktifkan aturan.**

Alasan: cabang keputusan tetap dapat dipahami dan diuji.

**(enforced)** `complexity: ["error", { max: 10 }]` pada [oxlint.config.ts](../../oxlint.config.ts). Ekstraksi harus memiliki nama dan tanggung jawab yang jelas.

```diff
- // oxlint-disable-next-line complexity
- function processArchive() { /* seluruh validasi, upload, dan pemulihan */ }
+ async function processArchive(): Promise<ArchiveMutation> {
+   const operation = await prepareUpload();
+   return publishUpload(operation);
+ }
```
