## 1. Bahasa dan tipe

### 1.1 Tipe ketat dan nilai kosong

**Pertahankan TypeScript `strict`, gunakan tipe spesifik, dan tangani `null`/`undefined` tanpa `any` atau non-null assertion.**

Alasan: nilai dari sesi, berkas, dan konfigurasi tidak selalu tersedia.

**(enforced)** `strict: true` dan pemeriksaan tipe dijalankan oleh `bun run typecheck`. Larangan `any` dan non-null assertion diperiksa manual; strict saja tidak melarang keduanya. `unknown` hanya untuk data yang belum dipercaya, lalu validasi sebelum digunakan. Ikuti pula pembatasan `unknown` pada antarmuka oleh plugin anti-slop, bukan menyebarkannya ke service.

```diff
- const name = (input as any).name;
- const email = student.email!.trim();
+ const parsed = studentDtoSchema.parse(input);
+ const email = parsed.email === null ? null : parsed.email.trim();
```

### 1.2 Cast yang dapat dibuktikan

**Utamakan narrowing; gunakan cast hanya pada batas pustaka yang membutuhkan invariant terverifikasi dan komentar `SAFETY:`.**

Alasan: cast tidak memvalidasi data saat runtime.

`as const` diizinkan. Cast berantai, termasuk melalui `unknown`, dilarang. **(enforced)** oxlint memeriksa cast berantai dan keberadaan komentar `SAFETY:`; reviewer memeriksa kebenaran invariant serta kebutuhan pengecualiannya. Komentar saja tidak membenarkan cast terhadap input mentah.

```diff
- const kind = requestKind as "student" | "lecturer";
+ if (requestKind !== "student" && requestKind !== "lecturer") {
+   return failure("VALIDATION_ERROR", "Jenis impor tidak sah.");
+ }
+ const kind = requestKind;
```

### 1.3 Sumber tipe dan kontrak ekspor

**Turunkan tipe input tervalidasi dari skema Zod dan nyatakan hasil fungsi publik melalui anotasi atau kontrak service bertipe.**

Alasan: kontrak tetap sinkron dengan validasi dan dapat ditinjau tanpa membaca implementasi.

Gunakan literal union untuk pilihan domain dan discriminated union untuk hasil operasi. Tipe DTO scaffold yang masih dideklarasikan terpisah tetap merupakan kondisi awal; selaraskan ketika kontrak tersebut diubah. Jangan mengganti tipe database yang dihasilkan Drizzle dengan skema duplikat.

```diff
- type Credentials = { email: string; password: number };
- type LoginResult = { ok: boolean; data?: Administrator; error?: ApiError };
+ type Credentials = z.infer<typeof signInCredentialsSchema>;
+ type LoginResult = Result<Administrator>;
+ export function createIdentityService(repository: IdentityRepository): IdentityService {
+   return { /* implementasi sesuai kontrak IdentityService */ };
+ }
```
