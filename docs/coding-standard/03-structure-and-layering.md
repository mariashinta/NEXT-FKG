## 3. Struktur dan batas modul

Contoh dalam standar ini menunjukkan pola, bukan bukti bahwa helper atau integrasi tersebut sudah tersedia. Implementasi dan status operasi tetap mengikuti [indeks API](../api-specs/_index.md).

### 3.1 Kepemilikan dan arah dependensi

**Tempatkan aturan bisnis di service modul, akses data di repository modul, dan terjemahan request/response di `src/app/`.**

Alasan: aturan domain dapat diuji tanpa UI dan adapter penyimpanan dapat diganti.

Arah dependensi adalah `app → index modul → service → repository/adapter`. Impor antarmodul melalui `@/modules/<nama>`, bukan internal modul lain. Impor relatif berlaku di dalam modul. `src/modules/shared/` hanya memuat kontrak atau fungsi lintas modul yang memang sama. Gunakan `import type` untuk dependensi tipe.

Server Components membaca melalui antarmuka modul. Server Actions menangani mutasi form; Route Handlers melayani berkas dan operasi sistem. Komponen klien memakai DTO aman untuk browser dan tidak mengimpor repository, koneksi DB, kredensial, atau entry point yang menarik implementasi server.

```diff
- import { db } from "@/modules/master-data/internal/database";
- await db.insert(students).values(input);
+ import type { MasterDataService } from "@/modules/master-data";
+ const result = await masterData.create(actor, "student", input);
```

Target database memakai Drizzle melalui repository pemilik. Supabase melayani Auth melalui modul Identitas & Akses. I/O objek Arsip melalui adapter S3 privat. Probe konektivitas PostgreSQL milik Operasi Sistem boleh memakai driver langsung untuk `select 1`; itu bukan akses data akademik. Rujukan: [arsitektur](../technical-specs/02-system-architecture.md), [struktur](../technical-specs/03-repository-structure.md), dan [definisi modul](../technical-specs/05-module-definitions.md).

### 3.2 Satu pemilik aturan dan kode yang diperlukan

**Simpan satu aturan bisnis pada satu pemilik dan hapus kode yang tidak memiliki kebutuhan saat ini.**

Alasan: satu perubahan persyaratan tidak memerlukan perbaikan aturan yang tersebar.

Hindari kode mati, kode yang dikomentari, opsi tanpa pemakai, dan wrapper yang hanya meneruskan panggilan tanpa menerjemahkan data, menegakkan kebijakan, atau mengisolasi integrasi. Jangan menyatukan fungsi hanya karena bentuknya mirip. Pisahkan satu berkas yang melayani fitur berbeda meskipun belum mencapai batas baris. Service penerus pada scaffold tetap dicatat sebagai stub sampai kartu implementasinya selesai, bukan dijadikan pola service final.

```diff
- const letterInPage = numericGrade >= 85 ? "A" : convertOtherGrades(numericGrade);
- const letterInExport = numericGrade >= 85 ? "A" : convertOtherGrades(numericGrade);
+ const grade = await grades.saveGradeEdits(actor, classId, edits);
+ // UI dan ekspor membaca hasil aturan Nilai dari modul pemilik.
```

### 3.3 Akses data sesuai kebutuhan

**Pilih kolom yang digunakan dan terapkan filter, paginasi, serta urutan sesuai kontrak operasi.**

Alasan: pembacaan terbatas menghindari transfer berlebih dan hasil daftar yang tidak stabil.

Daftar memakai default `page=1`, `limit=25`, batas `limit=100`, dan pemecah seri UUID sesuai [konvensi API](../api-specs/01-conventions.md#13-paginasi-dan-urutan). Ekspor dan roster memakai cakupan lengkap ketika kontrak mengharuskannya. Field PostgreSQL yang rutin difilter atau diurutkan memakai kolom bertipe sesuai model data, bukan dipindahkan ke JSON tanpa skema.

```diff
- const rows = await db.select().from(students);
- return rows.slice(offset, offset + limit);
+ const rows = await db
+   .select({ id: students.id, name: students.name })
+   .from(students)
+   .orderBy(asc(students.name), asc(students.id))
+   .limit(limit)
+   .offset(offset);
```
