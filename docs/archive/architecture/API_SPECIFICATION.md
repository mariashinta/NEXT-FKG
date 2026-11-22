> **Arsip historis.** Rancangan aktif berada di [spesifikasi teknis](../../technical-specs/_index.md) dan [spesifikasi API](../../api-specs/_index.md). Isi berikut menggambarkan rancangan terdahulu.

# Spesifikasi Data Access Layer & Server Actions: NEXT

> Referensi historis. Kontrak untuk implementasi berikutnya tersedia di [Spesifikasi API NEXT-FKG](../../api-specs/_index.md).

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
- `getTahunAjaranActive()`: Ambil semua tahun ajaran yang sedang aktif (`is_active: true`, mendukung multi-semester aktif).
- `createTahunAjaran(data)`: Tambah tahun ajaran baru.
- `updateTahunAjaran(id, data)`: Ubah data tahun ajaran.
- `toggleTahunAjaranActive(id, isActive: boolean)`: Aktifkan atau nonaktifkan semester tertentu secara independen (tidak terbatas 1 semester aktif).

### 1.3. Mata Kuliah
- `getMataKuliahAll()`: Ambil semua mata kuliah (tanpa SKS).
- `getMataKuliahByProdi(prodiId: string)`
- `getMataKuliahById(id: string)`
- `createMataKuliah(data)`: Tambah mata kuliah (kode, nama, prodi_id).
- `updateMataKuliah(id, data)`: Ubah data mata kuliah.
- `deleteMataKuliah(id)`: Hapus mata kuliah.

### 1.4. Mahasiswa
- `getMahasiswaAll()`
- `getMahasiswaByProdi(prodiId: string)`
- `getMahasiswaById(id: string)`
- `createMahasiswa(data)`
- `updateMahasiswa(id, data)`: Ubah data mahasiswa (Aksi tombol: Ubah).
- `deleteMahasiswa(id)`: Hapus data mahasiswa (Aksi tombol: Hapus).
- `bulkImportMahasiswa(dataArray: MahasiswaInsert[])`: Import banyak menggunakan insert array `supabase.from('mahasiswa').insert(dataArray)`.
- `downloadTemplateMahasiswa()`: Generate file statis/template Excel (dapat menggunakan static file endpoint).

### 1.5. Dosen
- `getDosenAll()`: Ambil daftar dosen (NIP, Nama, Departemen, Status).
- `getDosenById(id: string)`
- `createDosen(data)`: Tambah dosen dengan atribut `nip`, `nama`, `departemen`.
- `updateDosen(id, data: { nip, nama, departemen, is_active })`: Ubah data dosen (Pop-up modal: NIP, Nama, Departemen, Status Aktif/Tidak Aktif).
- `deleteDosen(id)`: Hapus data dosen (Aksi tombol: Hapus).
- `bulkImportDosen(dataArray: DosenInsert[])`: Import massal dosen dengan kolom `nip,nama,departemen`.
- `downloadTemplateDosen()`: Generate template impor dosen (`nip,nama,departemen`).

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

#### `createKelas`
- **Parameter:** `data: { mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, kapasitas, catatan? }`
- **Keterangan:** Sistem membentuk dan menyimpan `nama_kelas` dari jenjang dan kode program studi terpilih serta `tahun_angkatan`, dengan format `<jenjang> - <kode program studi> - <tahun angkatan>` (contoh: `S2 - MIKG - 2026`). Nilai ini tidak diisi bebas dan dihitung ulang saat program studi atau tahun angkatan diubah.
- **Normalisasi label:** Jika kode prodi pada data master sudah diawali jenjang yang sama (misalnya `S2-MIKG`), awalan itu tidak diulang pada bagian kode dalam nama kelas.

### 2.2. Kelas Mahasiswa
- `getMahasiswaByKelas(kelasId: string)`
- `addMahasiswaToKelas(kelasId: string, mahasiswaId: string)`
- `removeMahasiswaFromKelas(kelasId: string, mahasiswaId: string)`
- `bulkAddMahasiswaToKelas(kelasId: string, mahasiswaIds: string[])`: Modal tambah peserta dilengkapi filter program studi dan tahun angkatan.

### 2.3. Kelas Dosen
- `getDosenByKelas(kelasId: string)`: Mengembalikan Dosen PJMK dan semua Dosen Pengampu.
- `assignDosenToKelas(kelasId: string, dosenId: string, peran: 'pjmk' | 'pengampu')`: Penugasan dosen dengan filter departemen (baik untuk Dosen PJMK maupun Dosen Pengampu pada pop-up); Dosen Pengampu = Dosen Penguji.
- `removeDosenFromKelas(kelasId: string, dosenId: string)`: Fitur delete dosen pengampu dari daftar penugasan kelas.
  *Catatan:* Pada saat `remove` atau `assign`, aplikasikan _enforce PJMK constraint_ (Pastikan tepat 1 PJMK per kelas).

---

## 3. Modul Operasional

### 3.1. Dokumen Operasional
- `generateDHK(kelasId: string, format: 'pdf' | 'xlsx')`: Membentuk Daftar Hadir Kuliah (16 pertemuan) dalam format PDF atau Excel (.xlsx) tanpa dropdown ukuran kertas.
- `generateDHUN(kelasId: string, format: 'pdf' | 'xlsx')`: Membentuk Daftar Hadir Ujian dan Nilai terpadu dalam format PDF atau Excel (.xlsx) tanpa dropdown ukuran kertas; identitas angkatan, mata kuliah, dan semester diambil dari kelas terpilih pada Master Kelas.
- `generateFormNilai(kelasId: string, format: 'pdf' | 'xlsx')`: Membentuk formulir rekap nilai terisi dalam format PDF atau Excel (.xlsx) tanpa pilihan ukuran kertas, tanpa mode formulir kosong, dan tanpa dokumen gabungan terpisah.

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
- `getNilaiByKelas(kelasId: string)`: Mengambil peserta dan nilai untuk kelas yang sedang dibuka. Semester dan mata kuliah diturunkan dari detail kelas; layar tidak menyediakan filter kelas, semester, atau mata kuliah. Kelas tanpa nilai mengembalikan daftar kosong.
- `updateNilai(id: string, nilai: number)`
- `bulkInputNilai(dataArray: NilaiInsert[])`

---

## 4. Modul Arsip

### 4.1. Manajemen Arsip Digital
- `getArsipByKelas(kelasId: string)`: Mengambil seluruh record arsip DHK/DHUN milik kelas, diurutkan dari `created_at` terbaru. Tab Arsip Digital kelas hanya menampilkan hasil untuk `kelasId` tersebut.
- `uploadArsip(kelasId: string, file: File, tipe: 'dhk' | 'dhun')`: Mengunggah berkas ke `arsip-bucket`, lalu **menambahkan record baru** ke `arsip_dokumen` dengan status `sudah_unggah`. Setiap kelas dapat memiliki banyak record untuk tipe yang sama.
- `getStatusArsipTerbaru(kelasId: string)`: Menghasilkan status ringkasan DHK dan DHUN. Status `sudah_unggah` jika setidaknya ada satu record tersimpan untuk jenis tersebut; selain itu `menunggu`.
- `editArsip(id: string, action: 'preview' | 'append' | 'delete', newFile?: File)`: Aksi pada satu record:
  1. **Preview dokumen**: Membuka pratinjau berkas yang dipilih.
  2. **Unggah versi baru**: Membuat record unggahan baru dan mempertahankan semua record terdahulu.
  3. **Delete dokumen**: Menghapus record dan berkas yang dipilih saja. Status ringkasan menjadi `menunggu` hanya jika tidak ada record tersisa untuk jenis itu.

### 4.2. Dashboard & Rekapitulasi
- `getKelengkapanArsip(tahunAjaranId: string)`: Mengambil status terkini DHK dan DHUN per kelas (agregasi dari riwayat record) untuk divisualisasikan dalam dashboard dan tabel rekapitulasi.
