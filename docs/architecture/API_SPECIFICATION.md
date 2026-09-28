# Spesifikasi Data Access Layer & Server Actions: NEXT

Aplikasi ini menggunakan **Next.js 14+ (App Router)** dengan **Drizzle ORM** dan **Supabase**. Seluruh operasi mutasi dan pengambilan data dilakukan melalui **Next.js Server Actions** dan **Server Components** menggunakan Drizzle ORM yang terhubung langsung ke Supabase PostgreSQL, sementara autentikasi sesi dan penyimpanan berkas arsip dikelola via pustaka `@supabase/ssr`.

Berikut adalah spesifikasi fungsi-fungsi data access layer, yang dikelompokkan berdasarkan modul.

---

## 1. Modul Master Data

### 1.1. Program Studi

#### `getProgramStudiAll`
- **Parameter:** Tidak ada
- **Return Type:** `Promise<ProgramStudi[]>`
- **Contoh Penggunaan:**
  ```typescript
  const { data, error } = await supabase.from('program_studi').select('*');
  ```
- **Error Handling:** Jika `error` tidak null, kembalikan response atau lempar custom error.
- **Permission:** Administrator Akademik

#### `getProgramStudiById`
- **Parameter:** `id: string`
- **Return Type:** `Promise<ProgramStudi | null>`
- **Contoh Penggunaan:**
  ```typescript
  const { data, error } = await supabase.from('program_studi').select('*').eq('id', id).single();
  ```
- **Error Handling:** Tangani error `PGRST116` jika tidak ditemukan.
- **Permission:** Administrator Akademik

#### `createProgramStudi`
- **Parameter:** `data: Omit<ProgramStudi, 'id' | 'created_at'>`
- **Return Type:** `Promise<ProgramStudi>`
- **Contoh Penggunaan:**
  ```typescript
  const { data: result, error } = await supabase.from('program_studi').insert(data).select().single();
  ```
- **Error Handling:** Tangani error validasi dari Supabase (misal foreign key/unique constraint).
- **Permission:** Admin

#### `updateProgramStudi`
- **Parameter:** `id: string`, `data: Partial<ProgramStudi>`
- **Return Type:** `Promise<ProgramStudi>`
- **Contoh Penggunaan:**
  ```typescript
  const { data: result, error } = await supabase.from('program_studi').update(data).eq('id', id).select().single();
  ```
- **Error Handling:** Cek ketersediaan record sebelum update, lempar error jika tidak ditemukan.
- **Permission:** Admin

#### `deleteProgramStudi`
- **Parameter:** `id: string`
- **Return Type:** `Promise<boolean>`
- **Contoh Penggunaan:**
  ```typescript
  const { error } = await supabase.from('program_studi').delete().eq('id', id);
  ```
- **Error Handling:** Tangani pelanggaran `foreign key` jika masih terikat data lain.
- **Permission:** Admin

*(Pola serupa diterapkan pada entitas berikut)*

### 1.2. Tahun Ajaran
- `getTahunAjaranAll()`: Ambil semua tahun ajaran.
- `getTahunAjaranActive()`: Ambil tahun ajaran yang sedang aktif (`is_active: true`).
- `createTahunAjaran(data)`: Tambah tahun ajaran baru.
- `updateTahunAjaran(id, data)`: Ubah data tahun ajaran.
- `setTahunAjaranActive(id)`: Aktifkan satu tahun ajaran (dan nonaktifkan yang lain dalam satu transaksi atau logic berurutan).
- `deactivateTahunAjaran(id)`: Nonaktifkan tahun ajaran spesifik.

### 1.3. Mata Kuliah
- `getMataKuliahAll()`
- `getMataKuliahByProdi(prodiId: string)`
- `getMataKuliahById(id: string)`
- `createMataKuliah(data)`
- `updateMataKuliah(id, data)`
- `deleteMataKuliah(id)`

### 1.4. Mahasiswa
- `getMahasiswaAll()`
- `getMahasiswaByProdi(prodiId: string)`
- `getMahasiswaById(id: string)`
- `createMahasiswa(data)`
- `updateMahasiswa(id, data)`
- `bulkImportMahasiswa(dataArray: MahasiswaInsert[])`: Import banyak menggunakan insert array `supabase.from('mahasiswa').insert(dataArray)`.
- `downloadTemplateMahasiswa()`: Generate file statis/template Excel (dapat menggunakan static file endpoint).

### 1.5. Dosen
- `getDosenAll()`
- `getDosenById(id: string)`
- `createDosen(data)`
- `updateDosen(id, data)`
- `bulkImportDosen(dataArray: DosenInsert[])`
- `downloadTemplateDosen()`

---

## 2. Modul Kelas

### 2.1. Kelas
#### `getKelasByFilter`
- **Parameter:** `tahunAjaranId?: string`, `prodiId?: string`
- **Return Type:** `Promise<Kelas[]>`
- **Contoh Penggunaan:**
  ```typescript
  let query = supabase.from('kelas').select('*, mata_kuliah(*)');
  if (tahunAjaranId) query = query.eq('tahun_ajaran_id', tahunAjaranId);
  if (prodiId) query = query.eq('prodi_id', prodiId);
  const { data, error } = await query;
  ```
- **Permission:** Administrator Akademik

### 2.2. Kelas Mahasiswa
- `getMahasiswaByKelas(kelasId: string)`
- `addMahasiswaToKelas(kelasId: string, mahasiswaId: string)`
- `removeMahasiswaFromKelas(kelasId: string, mahasiswaId: string)`
- `bulkAddMahasiswaToKelas(kelasId: string, mahasiswaIds: string[])`

### 2.3. Kelas Dosen
- `getDosenByKelas(kelasId: string)`
- `assignDosenToKelas(kelasId: string, dosenId: string, peran: 'pjmk' | 'pengampu' | 'penguji')`
- `removeDosenFromKelas(kelasId: string, dosenId: string)`
  *Catatan:* Pada saat `remove` atau `assign`, aplikasikan _enforce PJMK constraint_ (Pastikan tepat 1 PJMK per kelas).

---

## 3. Modul Operasional

### 3.1. Dokumen Operasional
- `generateDHK(kelasId: string)`: Membentuk PDF Daftar Hadir Kuliah (Client-side dengan jsPDF/Server-side dengan api/route).
- `generateDHU(kelasId: string)`: Membentuk PDF Daftar Hadir Ujian.

### 3.2. Manajemen Nilai
#### `inputNilai`
- **Parameter:** `kelasId: string`, `mahasiswaId: string`, `nilai: number`
- **Return Type:** `Promise<Nilai>`
- **Contoh Penggunaan:**
  ```typescript
  const { data, error } = await supabase.from('nilai').upsert({ kelas_id: kelasId, mahasiswa_id: mahasiswaId, nilai });
  ```
- **Permission:** Administrator Akademik

- `getNilaiByKelas(kelasId: string)`
- `updateNilai(id: string, nilai: number)`
- `bulkInputNilai(dataArray: NilaiInsert[])`
- `generateRekapNilai(kelasId: string)`: Export Rekapitulasi ke PDF.

---

## 4. Modul Arsip

### 4.1. Manajemen Arsip
- `getArsipByKelas(kelasId: string)`
- `uploadArsip(kelasId: string, file: File, tipe: 'dhk' | 'dhu' | 'nilai')`: Menggunakan `supabase.storage.from('arsip_bucket').upload(...)` kemudian simpan metadatanya ke tabel `arsip_dokumen`.
- `updateStatusArsip(id: string, status: 'pending' | 'uploaded' | 'verified' | 'rejected', catatan?: string)`
- `verifyArsip(id: string)`
- `rejectArsip(id: string, catatanRevisi: string)`
- `deleteArsip(id: string)`: Hapus dari tabel dan bucket storage.

### 4.2. Dashboard
- `getKelengkapanArsip(tahunAjaranId: string)`: Mengambil status keseluruhan arsip untuk reporting dan divisualisasikan dalam dashboard.
