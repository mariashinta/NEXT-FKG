## 5. Penanganan kesalahan dan kontrak

### 5.1 Hasil domain dan kegagalan integrasi

**Kembalikan kegagalan bisnis sebagai `Result<T>` dan petakan kegagalan integrasi menjadi kode aman pada batas server.**

Alasan: pemanggil dapat membedakan input salah, penolakan akses, konflik, dan layanan gagal.

Gunakan `success`/`failure` serta `ApiError` dari `@/modules/shared`. Jangan menyamarkan kegagalan dengan hasil kosong, angka nol, atau log tanpa meneruskan kegagalan. Throw dari adapter diperbolehkan untuk kegagalan teknis yang ditangani pemilik operasi. Jangan membocorkan SQL, token, kredensial, atau key objek. Probe health boleh memetakan kegagalan ke status eksplisit `unavailable`.

```diff
- try { return await repository.listHistory(classId); }
- catch { return []; }
+ try {
+   return success(await repository.listHistory(classId));
+ } catch {
+   return failure("DEPENDENCY_UNAVAILABLE", "Arsip belum dapat dimuat. Coba lagi.");
+ }
```

### 5.2 Pemetaan kontrak dan umpan balik

**Pertahankan bentuk DTO, status HTTP, header berkas, dan pesan pengguna sesuai spesifikasi API aktif.**

Alasan: UI dan konsumen unduhan dapat menangani hasil secara konsisten.

Fungsi modul memakai `Result<T>`. HTTP JSON memakai `{ data }` atau `{ error }`, tanpa diskriminator `ok`. Health dan reset mempunyai bentuk khusus pada [operasi sistem](../api-specs/09-system.md). Gunakan status per operasi dari [konvensi API](../api-specs/01-conventions.md#14-status-http-dan-kode-bersama), bukan mengubah semua kegagalan menjadi `200` atau `503`. UI mempertahankan draft saat gagal dan membedakan keadaan memuat, kosong, dan gagal. Kontrak berkas mengikuti spesifikasi impor, cetak, dan Arsip.

```diff
- return Response.json(result);
+ if (!result.ok) {
+   return Response.json({ error: result.error }, { status: 400 });
+ }
+ return Response.json({ data: result.data });
```

Contoh `400` hanya untuk cabang `VALIDATION_ERROR`; kode kegagalan lain memakai status kontraknya.
