## 6. Konkurensi dan transaksi

### 6.1 Atomisitas dan urutan efek

**Jalankan perubahan database yang harus atomik dalam satu transaksi dan teruskan konteks transaksi ke modul yang terlibat.**

Alasan: kegagalan sebagian tidak meninggalkan kelas, roster, atau nilai dalam keadaan tidak konsisten.

Validasi relasi yang dapat berubah, mutasi, audit yang diwajibkan, dan `updated_at` memakai transaksi yang sama. Segarkan UI setelah commit berhasil. Jalankan pekerjaan paralel hanya jika independen, seperti probe health. Lepaskan koneksi dan resource dalam `finally` ketika operasi memilikinya.

```diff
- await insertClass(input);
- await assignLecturers(input);
+ await db.transaction(async (tx) => {
+   await insertClass(tx, input);
+   await assignLecturers(tx, input);
+ });
+ revalidatePath("/kelas");
```

### 6.2 Transisi status dan I/O objek

**Pusatkan transisi status pada modul pemilik dan tangani I/O Arsip melalui jurnal serta operasi idempoten.**

Alasan: database dan S3 tidak berbagi transaksi; timeout tidak selalu berarti operasi objek gagal.

Ikuti [tabel transisi data](../technical-specs/06-data-model.md#67-status-transisi-dan-indeks) dan [mesin status Arsip](../technical-specs/12-archive-storage.md#1243-mesin-status-dan-rekonsiliasi). Verifikasi pelaku, guard, dan status sebelum efek. Jurnal `pending` dicatat sebelum I/O objek. Konfirmasi objek sebelum publikasi hasil dalam transaksi singkat. Jangan menahan transaksi database selama transfer S3. Serialisasikan pekerjaan per ID operasi, cek ulang status, dan putar ulang hasil terminal untuk `requestId` yang sama. Tolak pemakaian ID dengan fingerprint berbeda; hasil ambigu tetap `pending` sampai terverifikasi.

```diff
- await objectStore.put(key, file, checksum);
- await insertHistory(input);
+ const operation = await recordPendingUpload(input);
+ await objectStore.put(operation.key, file, checksum);
+ return confirmAndPublishUpload(operation);
```
