## 9. Keamanan dan rahasia

Setiap subbagian memetakan tepat satu kontrol pada [spesifikasi keamanan](../technical-specs/07-security.md#71-peta-ancaman-dan-kontrol). Aturan berlaku pada implementasi yang diselesaikan atau diubah. Gap scaffold tetap dicatat pada kartu pemilik, tidak dinyatakan aman karena ada tipe Administrator atau respons mock. Cuplikan memperlihatkan pola kontrol dan tidak menyatakan helper sudah tersedia.

### 9.1 SEC-01: Sesi dan akses server

**Verifikasi sesi dan profil Administrator pada setiap entry point server internal lalu teruskan konteks akses dari server.**

Alasan: URL langsung dan pemanggilan action tetap harus menjalani otorisasi.

Proxy atau layout tidak menggantikan pemeriksaan pada operasi. Jangan menerima `actor` dari browser. `scaffoldAdministrator` tetap stub lokal, bukan autentikasi untuk operasi yang dinyatakan selesai.

```diff
- const actor = scaffoldAdministrator;
+ const identity = await identityService.requireAdministrator();
+ if (!identity.ok) return Response.json({ error: identity.error }, { status: 401 });
+ const actor = identity.data;
```

Contoh `401` adalah cabang sesi tidak sah. Profil sah tanpa peran Administrator memakai `403`.

### 9.2 SEC-02: Origin mutasi

**Validasi same-origin pada Route Handler yang memutasi dengan cookie dan pertahankan pemeriksaan origin Server Actions.**

Alasan: sesi browser tidak boleh dipakai oleh origin lain untuk mengubah data.

Bandingkan origin lengkap dengan origin aplikasi, bukan hanya hostname. Kebijakan reset mengikuti batas khusus SEC-10. Tangani origin hilang sesuai kontrak pemanggil; jangan menerima sembarang origin.

```diff
- if (new URL(origin).hostname === "localhost") await mutate();
+ if (origin !== environment.APP_ORIGIN) {
+   return Response.json({ error: { code: "FORBIDDEN", message: "Akses ditolak." } }, { status: 403 });
+ }
```

### 9.3 SEC-03: Input dan target operasi

**Validasi input di server dengan Zod, periksa relasi sumber daya terhadap kelas yang diminta, dan tegakkan constraint database.**

Alasan: validasi klien dan UUID yang valid tidak membuktikan target operasi boleh diakses.

Parsing input dilakukan di batas server lalu hasil tervalidasi diteruskan. Cek ulang relasi yang dapat berubah dalam transaksi. Validasi form di browser tetap membantu umpan balik, tetapi bukan kontrol otoritatif.

```diff
- await repository.openPreview(archiveId);
+ const input = previewInputSchema.parse({ classId, archiveId });
+ return archive.openPreview(actor, input.classId, input.archiveId);
+ // Modul Arsip memastikan entri memang berada dalam kelas tersebut.
```

### 9.4 SEC-04: Akses PostgreSQL

**Gunakan role runtime minimum, RLS, query berparameter, dan konteks transaksi dari sesi terverifikasi.**

Alasan: hak koneksi dan identitas transaksi harus membatasi akses data akademik.

Role runtime bukan pemilik tabel dan tidak memiliki `BYPASSRLS`. Role migrasi dan rekonsiliasi terpisah. Lookup profil minimum mengikuti identitas Auth terverifikasi. Skema `academic` tetap privat dan konteks identitas dilepas pada commit/rollback. Buktikan penolakan tanpa konteks serta non-Administrator melalui integrasi DB, bukan repository memori.

```diff
- await sql.unsafe(`select id from academic.mahasiswa where id = '${id}'`);
+ await sql`select id from academic.mahasiswa where id = ${id}`;
```

Contoh tagged template menunjukkan parameter terikat. Query domain final tetap ditempatkan pada repository Drizzle.

### 9.5 SEC-05: Autentikasi dan cookie

**Verifikasi kredensial serta sesi melalui Supabase Auth, gunakan pesan login umum, dan uji pembatasan percobaan masuk.**

Alasan: data scaffold atau cookie yang belum diverifikasi bukan bukti identitas.

Gunakan `@supabase/ssr` sesuai [siklus sesi](../technical-specs/09-authentication-and-authorization.md#92-siklus-sesi). Cookie memakai `HttpOnly`, `SameSite=Lax`, dan `Secure` pada HTTPS, dengan pengecualian HTTP loopback lokal. Refresh cookie hanya pada entry point yang mendukungnya. `cookies()` bersifat async pada versi Next.js terpasang.

```diff
- return failure("UNAUTHENTICATED", "Alamat surel tidak terdaftar.");
+ return failure("UNAUTHENTICATED", "Alamat surel atau kata sandi tidak sesuai.");
```

### 9.6 SEC-06: Impor dan unggah

**Batasi request, ukuran berkas, tipe, signature, struktur, dan pemrosesan workbook sebelum penyimpanan atau parsing penuh.**

Alasan: ekstensi atau MIME dari browser dapat dipalsukan dan workbook dapat menghabiskan resource.

Arsip menerima PDF/JPEG/PNG sampai 5.242.880 byte sesuai [kontrak Arsip](../technical-specs/12-archive-storage.md#1241-alur-unggah). Impor mengikuti batas format, header, dan baris pada [kontrak impor](../api-specs/03-master-data.md#314-importmasterrows) serta [templat](../templates/IMPORT_TEMPLATES_SPECIFICATION.md). Sanitasi nama untuk metadata tampilan. Namai batas sebagai konstanta kebijakan, bukan angka tersebar.

```diff
- if (file.name.endsWith(".pdf")) await store(file);
+ if (file.size === 0 || file.size > MAX_ARCHIVE_BYTES) return rejectSize();
+ const validatedFile = await validateArchiveSignatureAndMime(file);
+ await store(validatedFile);
```

### 9.7 SEC-07: Objek privat

**Gunakan bucket privat, key buatan server, izin S3 minimum, dan pemeriksaan kelas sebelum akses objek.**

Alasan: nama berkas pengguna tidak boleh menentukan sasaran penulisan atau akses publik.

Stack lokal menjalankan SeaweedFS 4.54 pada layanan kerja dan uji terpisah. Tes stack memverifikasi bucket privat, izin runtime yang dibatasi ke bucket, operasi objek, checksum, dan pembedaan objek hilang dari gangguan layanan. Alur aplikasi untuk unggah dan pratinjau berotorisasi belum terhubung ke storage.

```diff
- const key = file.name;
- return publicBucketUrl + key;
+ const key = createArchiveObjectKey(classId, requestId);
+ return archive.openPreview(actor, classId, archiveId);
```

### 9.8 SEC-08: Respons dan konten privat

**Terapkan CSP sesuai kebutuhan aplikasi, escaping konten, MIME izin, `nosniff`, dan `no-store` untuk data atau berkas privat.**

Alasan: browser tidak boleh menafsirkan isi akademik sebagai kode atau menyimpan salinan privat melalui cache bersama.

Gunakan nama aman pada `Content-Disposition`; bedakan `inline` untuk pratinjau dan `attachment` untuk unduhan. Hindari penyisipan HTML mentah dari data pengguna. Konfigurasi CSP mengizinkan sumber UI dan pratinjau yang dibutuhkan sesuai spesifikasi, tanpa wildcard untuk mengatasi kegagalan.

```diff
- return new Response(bytes);
+ return new Response(bytes, {
+   headers: {
+     "Content-Type": validatedMime,
+     "Cache-Control": "no-store",
+     "X-Content-Type-Options": "nosniff",
+   },
+ });
```

### 9.9 SEC-09: Health lokal

**Batasi health ke listener loopback dan keluarkan status dependensi tanpa rincian infrastruktur atau kesalahan internal.**

Alasan: health diperlukan operator lokal tanpa membocorkan alamat layanan atau rahasia.

Pemeriksaan hostname request melengkapi binding loopback, tidak menggantikannya. Gunakan `200` saat semua probe siap dan `503` ketika ada dependensi tidak tersedia, dengan `no-store`.

```diff
- return Response.json({ databaseUrl, error: error.message });
+ return Response.json({ status: "unavailable", dependencies }, {
+   status: 503, headers: { "Cache-Control": "no-store" },
+ });
```

### 9.10 SEC-10: Reset stack uji

**Daftarkan reset hanya pada build uji dan verifikasi token terpisah, loopback, identitas stack, kredensial khusus, serta lock eksklusif sebelum mutasi.**

Alasan: reset tidak boleh menyentuh stack kerja atau berjalan bersamaan dengan operasi aktif.

Ikuti [konfigurasi reset](../technical-specs/11-environment-configuration.md#113-registrasi-dan-isolasi-reset) dan [kontrak sistem](../api-specs/09-system.md). Kesamaan target DB, proyek Auth, dan namespace bucket dibuktikan sebelum perubahan. Build produksi menolak reset aktif. Handler scaffold saat ini menolak pemulihan dengan `503`; itu belum membuktikan reset, lock, dan rekonstruksi data berhasil.

```diff
- await resetDatabase(process.env.DATABASE_URL);
+ await verifyTestStackIdentity(environment);
+ await withExclusiveResetLock(() => resetVerifiedTestStack(environment));
```

### 9.11 SEC-11: Konfigurasi dan log

**Baca konfigurasi aplikasi melalui modul tervalidasi dan simpan rahasia hanya pada sisi server serta environment stack yang sesuai.**

Alasan: konfigurasi tersebar dan log mentah memperbesar kemungkinan kebocoran.

Gunakan `readEnvironment()` dari `@/server/config`; perluas skema ketika implementasi membutuhkan variabel target yang belum ada. Akses `process.env` langsung dibatasi pada validator, launcher/build, dan konfigurasi runner tes. Jangan mengekspor rahasia melalui `NEXT_PUBLIC_*`, respons, atau Git. `.env.example` hanya berisi nilai sintetis. Log terstruktur berisi kode, ID permintaan, durasi, dan dependensi gagal; tanpa kata sandi, token, path privat, nilai akademik, atau isi dokumen.

```diff
- console.error({ password, token, file, error });
- const bucket = process.env.S3_BUCKET;
+ const environment = readEnvironment();
+ logger.error({ code: "DEPENDENCY_UNAVAILABLE", requestId, dependency: "s3" });
```

### 9.12 SEC-12: Formula spreadsheet

**Tulis teks pengguna sebagai sel string XLSX dan lindungi field CSV yang berpotensi menjadi formula sebelum escaping CSV.**

Alasan: data akademik harus tetap berupa teks ketika dibuka pada aplikasi spreadsheet.

Jangan membentuk objek formula ExcelJS dari input pengguna. Guard CSV menangani awalan formula beserta whitespace/kontrol yang relevan, lalu melakukan escaping quote, delimiter, dan newline. Buktikan dengan input berbahaya dan isi berkas keluaran.

```diff
- worksheet.getCell("A2").value = { formula: studentName };
- const csvField = escapeCsv(studentName);
+ worksheet.getCell("A2").value = studentName;
+ const csvField = escapeCsv(protectSpreadsheetText(studentName));
```
