## 2. Penamaan

### 2.1 Berkas dan simbol

**Ikuti penamaan scaffold dan gunakan nama yang menyatakan tanggung jawab.**

Alasan: lokasi implementasi dapat diperkirakan tanpa mencari seluruh repositori.

| Elemen | Pola | Contoh |
| --- | --- | --- |
| Berkas dan folder aplikasi | kebab-case | `scaffold-page.tsx`, `memory-repository.ts`, `master-data/` |
| Berkas konvensi modul | nama peran | `index.ts`, `service.ts`, `types.ts`, `schemas.ts`, `repository.ts` |
| Berkas khusus Next.js | konvensi framework | `page.tsx`, `layout.tsx`, `route.ts`, `[kelasId]/` |
| Komponen, kelas, tipe | PascalCase | `ScaffoldPage`, `MemoryMasterDataRepository`, `GradeSheet` |
| Fungsi dan variabel | camelCase | `createGradesService`, `classId` |
| Hook React | useCamelCase | `useClassParticipants` |
| Konstanta kebijakan bersama | SCREAMING_SNAKE_CASE | `MAX_ARCHIVE_BYTES` |
| Skema | camelCase dengan akhiran Schema | `signInCredentialsSchema` |
| Tes unit/integrasi | `*.test.ts` atau `*.test.tsx` | `service.test.ts` |
| Tes browser | `*.spec.ts` | `login-and-template.spec.ts` |

```diff
- // src/components/GradeForm.tsx
- export function grade_form() {}
+ // src/components/grade-form.tsx
+ export function GradeForm(): React.JSX.Element { /* tampilan form */ }
```

### 2.2 Bahasa domain dan nama database

**Gunakan bahasa Inggris untuk identifier kode dan pertahankan istilah domain serta nama database dari spesifikasi aktif.**

Alasan: pemetaan DTO ke penyimpanan tetap jelas tanpa mengubah istilah yang dilihat pengguna.

Variabel/DTO memakai camelCase. Tabel, kolom, dan enum PostgreSQL memakai snake_case sesuai [model data](../technical-specs/06-data-model.md); foreign key mengikuti relasi yang didefinisikan di sana. UI, pesan pengguna, dan dokumentasi memakai bahasa Indonesia. Nilai literal domain seperti `PPDGS`, `Ganjil`, dan `menunggu` mengikuti kontrak, bukan diterjemahkan bebas.

```diff
- type ArchiveStatus = "waiting" | "uploaded";
- const kelas_id = input.kelas_id;
+ type ArchiveStatus = "menunggu" | "sudah_unggah";
+ const classId = input.classId;
+ // Pemetaan repository: classId ke kolom kelas_id.
```
