> **Arsip historis.** Rancangan aktif berada di [spesifikasi teknis](../../technical-specs/_index.md) dan [spesifikasi API](../../api-specs/_index.md). Isi berikut menggambarkan rancangan terdahulu.

# Desain Skema Database: Sistem Manajemen Operasional Akademik Pascasarjana & Spesialis Kedokteran Gigi (NEXT)

Dokumen ini menjelaskan struktur database, kebijakan keamanan, fungsi, trigger, serta relasi entitas untuk aplikasi NEXT. Database ini dioptimalkan untuk berjalan di atas ekosistem **Supabase (PostgreSQL)**, memanfaatkan fitur bawaan seperti `auth.users`, Row Level Security (RLS), dan Supabase Storage.

---

## 1. Entity Relationship Diagram (ERD)

Berikut adalah relasi antar tabel dalam database NEXT:

```mermaid
erDiagram
    auth_users ||--o| profiles : "extends"
    profiles ||--o{ nilai : "input_by"
    profiles ||--o{ arsip_dokumen : "uploaded/verified_by"
    profiles ||--o| dosen : "linked_to"
    
    program_studi ||--o{ mata_kuliah : "has"
    program_studi ||--o{ mahasiswa : "has"
    program_studi ||--o{ kelas : "has"
    
    tahun_ajaran ||--o{ kelas : "has"
    mata_kuliah ||--o{ kelas : "has"
    
    kelas ||--o{ kelas_mahasiswa : "has"
    mahasiswa ||--o{ kelas_mahasiswa : "enrolled_in"
    
    kelas ||--o{ kelas_dosen : "has"
    dosen ||--o{ kelas_dosen : "teaches"
    
    kelas ||--o{ nilai : "has"
    mahasiswa ||--o{ nilai : "receives"
    
    kelas ||--o{ arsip_dokumen : "has"
```

---

## 2. Struktur Tabel

### 2.1 profiles
Ekstensi dari `auth.users` Supabase untuk menyimpan profil pengguna.

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| `id` | UUID | PK, FK ke `auth.users(id)` |
| `full_name` | VARCHAR | Nama lengkap pengguna |
| `email` | VARCHAR | Email pengguna |
| `role` | ENUM | `admin`, `dosen` |
| `avatar_url` | TEXT | URL foto profil |
| `created_at` | TIMESTAMPTZ | Waktu pembuatan |
| `updated_at` | TIMESTAMPTZ | Waktu pembaruan terakhir |

### 2.2 program_studi
Daftar program studi spesialis, magister, dan doktor.

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| `id` | UUID | PK |
| `kode` | VARCHAR | UNIQUE (misal: PPDGS-RAD, S2-MIKG, S3-DIKG) |
| `nama` | VARCHAR | Nama program studi |
| `jenjang` | ENUM | `PPDGS`, `S2`, `S3` |
| `kapasitas_default` | INT | Kapasitas default kelas |
| `is_active` | BOOLEAN | Status aktif (default: true) |
| `created_at` | TIMESTAMPTZ | - |
| `updated_at` | TIMESTAMPTZ | - |

### 2.3 tahun_ajaran
Tahun akademik dan semester berjalan (mendukung multi-semester aktif).

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| `id` | UUID | PK |
| `tahun_mulai` | INT | Contoh: 2026 |
| `tahun_selesai` | INT | Contoh: 2027 |
| `semester` | ENUM | `Ganjil`, `Genap`, `Antara` |
| `is_active` | BOOLEAN | Status aktif (dapat lebih dari 1 semester aktif bersamaan) |
| `created_at` | TIMESTAMPTZ | - |
| `updated_at` | TIMESTAMPTZ | - |

### 2.4 mata_kuliah
Daftar mata kuliah per program studi (kolom SKS dihapus).

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| `id` | UUID | PK |
| `kode` | VARCHAR | UNIQUE |
| `nama` | VARCHAR | Nama mata kuliah |
| `program_studi_id` | UUID | FK ke `program_studi` |
| `deskripsi` | TEXT | Nullable |
| `is_active` | BOOLEAN | Default: true |
| `created_at` | TIMESTAMPTZ | - |
| `updated_at` | TIMESTAMPTZ | - |

### 2.5 mahasiswa
Data induk mahasiswa.

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| `id` | UUID | PK |
| `nim` | VARCHAR | UNIQUE |
| `nama` | VARCHAR | Nama mahasiswa |
| `angkatan` | INT | Tahun masuk |
| `program_studi_id` | UUID | FK ke `program_studi` |
| `status` | ENUM | `aktif`, `cuti`, `lulus`, `mengundurkan_diri` |
| `email` | VARCHAR | Nullable |
| `no_telepon` | VARCHAR | Nullable |
| `created_at` | TIMESTAMPTZ | - |
| `updated_at` | TIMESTAMPTZ | - |

### 2.6 dosen
Data tenaga pengajar dosen (disimpan NIP, Nama, dan Departemen).

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| `id` | UUID | PK |
| `nip` | VARCHAR | UNIQUE global |
| `nama` | VARCHAR | Nama lengkap dosen |
| `departemen` | VARCHAR | Nama departemen di lingkungan FKG |
| `email` | VARCHAR | Nullable |
| `no_telepon` | VARCHAR | Nullable |
| `user_id` | UUID | Nullable, FK ke `profiles` (akun login) |
| `is_active` | BOOLEAN | Default: true |
| `created_at` | TIMESTAMPTZ | - |
| `updated_at` | TIMESTAMPTZ | - |

### 2.7 kelas
Data kelas yang dibuka pada suatu semester. Nama kelas mengikuti format `<jenjang> - <kode program studi> - <tahun angkatan>`; aplikasi membentuknya dari program studi dan tahun angkatan, bukan dari label bebas. Jika kode pada data master sudah diawali jenjang yang sama (misalnya `S2-MIKG`), awalan itu tidak diulang dalam nama kelas (`S2 - MIKG - 2026`).

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| `id` | UUID | PK |
| `mata_kuliah_id` | UUID | FK ke `mata_kuliah` |
| `tahun_ajaran_id` | UUID | FK ke `tahun_ajaran` |
| `program_studi_id` | UUID | FK ke `program_studi` |
| `tahun_angkatan` | INT | Tahun angkatan rombel mahasiswa |
| `nama_kelas` | VARCHAR(50) | Wajib; dibentuk otomatis, contoh `S2 - MIKG - 2026` |
| `kapasitas` | INT | Default: 30 |
| `status` | ENUM | `draft`, `aktif`, `selesai` |
| `catatan` | TEXT | Nullable |
| `created_at` | TIMESTAMPTZ | - |
| `updated_at` | TIMESTAMPTZ | - |

### 2.8 kelas_mahasiswa
Relasi enrollment mahasiswa ke dalam kelas.

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| `id` | UUID | PK |
| `kelas_id` | UUID | FK ke `kelas`. UNIQUE bersama mahasiswa_id |
| `mahasiswa_id` | UUID | FK ke `mahasiswa` |
| `created_at` | TIMESTAMPTZ | - |

### 2.9 kelas_dosen
Penugasan dosen dalam sebuah kelas (Dosen Pengampu = Dosen Penguji).

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| `id` | UUID | PK |
| `kelas_id` | UUID | FK ke `kelas`. UNIQUE bersama dosen_id & peran |
| `dosen_id` | UUID | FK ke `dosen` |
| `peran` | ENUM | `pjmk`, `pengampu` |
| `created_at` | TIMESTAMPTZ | - |
| Constraint | - | Maksimal 1 PJMK per kelas (via Partial Unique Index) |

### 2.10 nilai
Data penilaian mahasiswa per kelas.

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| `id` | UUID | PK |
| `kelas_id` | UUID | FK ke `kelas`. UNIQUE bersama mahasiswa_id |
| `mahasiswa_id` | UUID | FK ke `mahasiswa` |
| `nilai_angka` | DECIMAL(5,2)| CHECK 0-100 |
| `nilai_huruf` | VARCHAR | Hasil konversi angka atau input langsung A/B+/B/C+/C/D/E |
| `metode_input` | VARCHAR(10) | `angka` atau `huruf`; menentukan sumber nilai per mahasiswa |
| `catatan` | TEXT | Nullable |
| `input_by` | UUID | FK ke `profiles` |
| `created_at` | TIMESTAMPTZ | - |
| `updated_at` | TIMESTAMPTZ | - |

### 2.11 arsip_dokumen
Penyimpanan metadata historis setiap unggahan dokumen operasional kelas (DHK dan DHUN). Beberapa record untuk kombinasi `kelas_id` dan `jenis_dokumen` diperbolehkan; status ringkasan kelas dihitung dari record yang masih tersimpan.

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| `id` | UUID | PK |
| `kelas_id` | UUID | FK ke `kelas` |
| `jenis_dokumen` | ENUM | `dhk`, `dhun` |
| `file_url` | TEXT | Supabase storage URL |
| `file_name` | VARCHAR | Nama asli file |
| `file_size` | INT | CHECK <= 5242880 (5MB) |
| `file_type` | VARCHAR | MIME type file |
| `status` | ENUM | `menunggu`, `sudah_unggah` |
| `uploaded_by` | UUID | FK ke `profiles` |
| `catatan` | TEXT | Nullable |
| `created_at` | TIMESTAMPTZ | - |
| `updated_at` | TIMESTAMPTZ | - |

---

## 3. Indexes

Pembuatan index untuk optimalisasi performa query:
1. `idx_mahasiswa_nim`: Mempercepat pencarian mahasiswa berdasarkan NIM.
2. `idx_dosen_nip`: Mempercepat pencarian dosen berdasarkan NIP.
3. `idx_mata_kuliah_kode`: Mempercepat pencarian MK.
4. `idx_kelas_ta_mk`: Pencarian kelas pada tahun ajaran dan mata kuliah tertentu.
5. `idx_kelas_dosen_kelas_id`: Mempercepat load daftar dosen di suatu kelas.
6. `idx_kelas_mahasiswa_kelas_id`: Mempercepat load mahasiswa di suatu kelas.
7. `idx_nilai_kelas_mahasiswa`: Cepat menemukan nilai mahasiswa tertentu.
8. `idx_arsip_kelas_jenis_created`: Memuat riwayat unggahan per kelas dan jenis dokumen dari yang terbaru.

---

## 4. Functions & Triggers

1. **`trg_calc_nilai_huruf`**: Menghitung nilai huruf dari `nilai_angka` sesuai BR-005 untuk baris bermetode `angka`; baris bermetode `huruf` menyimpan pilihan langsung dan mengosongkan `nilai_angka`.
2. **`enforce_single_pjmk`**: Partial unique index yang memastikan pada tabel `kelas_dosen` dalam satu `kelas_id` hanya boleh ada maksimal 1 entri dengan `peran = 'pjmk'`.

---

## 5. Storage Buckets

Bucket yang digunakan adalah **`arsip_bucket`**.
- File dibuat private dan membutuhkan autentikasi (Supabase RLS).
- Kebijakan Storage:
  - Admin (Administrator Akademik): Full Access (Insert, Select, Update, Delete)

---

## 6. Migration SQL & Seed Data

Berikut adalah script lengkap (Migration, Table Creation, Constraints, Enums, RLS, Storage Setup, dan Seed Data). Dapat dieksekusi secara langsung di SQL Editor Supabase.

```sql
-- 1. Buat Tipe Enum
CREATE TYPE user_role AS ENUM ('admin', 'dosen');
CREATE TYPE jenjang_prodi AS ENUM ('PPDGS', 'S2', 'S3');
CREATE TYPE semester_tipe AS ENUM ('Ganjil', 'Genap', 'Antara');
CREATE TYPE status_mahasiswa AS ENUM ('aktif', 'cuti', 'lulus', 'mengundurkan_diri');
CREATE TYPE status_kelas AS ENUM ('draft', 'aktif', 'selesai');
CREATE TYPE peran_dosen_kelas AS ENUM ('pjmk', 'pengampu');
CREATE TYPE jenis_dokumen_arsip AS ENUM ('dhk', 'dhun');
CREATE TYPE status_dokumen AS ENUM ('menunggu', 'sudah_unggah');

-- 2. Buat Tabel

-- 2.1. profiles
CREATE TABLE profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    role user_role DEFAULT 'admin'::user_role NOT NULL,
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2.2. program_studi
CREATE TABLE program_studi (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kode VARCHAR(50) UNIQUE NOT NULL,
    nama VARCHAR(255) NOT NULL,
    jenjang jenjang_prodi NOT NULL,
    kapasitas_default INT DEFAULT 30,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2.3. tahun_ajaran
CREATE TABLE tahun_ajaran (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tahun_mulai INT NOT NULL,
    tahun_selesai INT NOT NULL,
    semester semester_tipe NOT NULL,
    is_active BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2.4. mata_kuliah (SKS dihapus)
CREATE TABLE mata_kuliah (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kode VARCHAR(50) UNIQUE NOT NULL,
    nama VARCHAR(255) NOT NULL,
    program_studi_id UUID REFERENCES program_studi(id) ON DELETE RESTRICT,
    deskripsi TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2.5. mahasiswa
CREATE TABLE mahasiswa (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nim VARCHAR(50) UNIQUE NOT NULL,
    nama VARCHAR(255) NOT NULL,
    angkatan INT NOT NULL,
    program_studi_id UUID REFERENCES program_studi(id) ON DELETE RESTRICT,
    status status_mahasiswa DEFAULT 'aktif',
    email VARCHAR(255),
    no_telepon VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2.6. dosen (NIP, Nama, Departemen)
CREATE TABLE dosen (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nip VARCHAR(100) UNIQUE NOT NULL,
    nama VARCHAR(255) NOT NULL,
    departemen VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    no_telepon VARCHAR(50),
    user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2.7. kelas (Nama kelas dibentuk dari jenjang, kode prodi, dan tahun angkatan)
CREATE TABLE kelas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mata_kuliah_id UUID REFERENCES mata_kuliah(id) ON DELETE CASCADE NOT NULL,
    tahun_ajaran_id UUID REFERENCES tahun_ajaran(id) ON DELETE CASCADE NOT NULL,
    program_studi_id UUID REFERENCES program_studi(id) ON DELETE CASCADE NOT NULL,
    tahun_angkatan INT NOT NULL,
    nama_kelas VARCHAR(50) NOT NULL,
    kapasitas INT NOT NULL DEFAULT 30,
    status status_kelas DEFAULT 'draft',
    catatan TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2.8. kelas_mahasiswa
CREATE TABLE kelas_mahasiswa (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kelas_id UUID REFERENCES kelas(id) ON DELETE CASCADE NOT NULL,
    mahasiswa_id UUID REFERENCES mahasiswa(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(kelas_id, mahasiswa_id)
);

-- 2.9. kelas_dosen (PJMK dan Pengampu; Pengampu = Penguji)
CREATE TABLE kelas_dosen (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kelas_id UUID REFERENCES kelas(id) ON DELETE CASCADE NOT NULL,
    dosen_id UUID REFERENCES dosen(id) ON DELETE CASCADE NOT NULL,
    peran peran_dosen_kelas NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(kelas_id, dosen_id, peran)
);

-- 2.10. nilai
CREATE TABLE nilai (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kelas_id UUID REFERENCES kelas(id) ON DELETE CASCADE NOT NULL,
    mahasiswa_id UUID REFERENCES mahasiswa(id) ON DELETE CASCADE NOT NULL,
    nilai_angka DECIMAL(5,2) CHECK (nilai_angka >= 0 AND nilai_angka <= 100),
    nilai_huruf VARCHAR(5),
    metode_input VARCHAR(10) NOT NULL DEFAULT 'angka' CHECK (metode_input IN ('angka', 'huruf')),
    catatan TEXT,
    input_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(kelas_id, mahasiswa_id),
    CONSTRAINT chk_nilai_huruf CHECK (nilai_huruf IS NULL OR nilai_huruf IN ('A', 'B+', 'B', 'C+', 'C', 'D', 'E'))
);

-- 2.11. arsip_dokumen (DHK dan DHUN, status: menunggu, sudah_unggah)
CREATE TABLE arsip_dokumen (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kelas_id UUID REFERENCES kelas(id) ON DELETE CASCADE NOT NULL,
    jenis_dokumen jenis_dokumen_arsip NOT NULL,
    file_url TEXT,
    file_name VARCHAR(255),
    file_size INT CHECK (file_size <= 5242880),
    file_type VARCHAR(100),
    status status_dokumen DEFAULT 'menunggu',
    uploaded_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    catatan TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Hapus constraint lama agar record histori berulang dapat disimpan.
ALTER TABLE arsip_dokumen DROP CONSTRAINT IF EXISTS arsip_dokumen_kelas_id_jenis_dokumen_key;

-- 3. Indexes
CREATE INDEX idx_mahasiswa_nim ON mahasiswa(nim);
CREATE INDEX idx_dosen_nip ON dosen(nip);
CREATE INDEX idx_mata_kuliah_kode ON mata_kuliah(kode);
CREATE INDEX idx_kelas_ta_mk ON kelas(tahun_ajaran_id, mata_kuliah_id);
CREATE INDEX idx_kelas_dosen_kelas_id ON kelas_dosen(kelas_id);
CREATE INDEX idx_kelas_mahasiswa_kelas_id ON kelas_mahasiswa(kelas_id);
CREATE INDEX idx_nilai_kelas_mahasiswa ON nilai(kelas_id, mahasiswa_id);
CREATE INDEX idx_arsip_kelas_jenis_created ON arsip_dokumen(kelas_id, jenis_dokumen, created_at DESC);

-- Partial Unique Index untuk enforce maksimal 1 PJMK per kelas
CREATE UNIQUE INDEX trg_enforce_one_pjmk ON kelas_dosen (kelas_id) WHERE peran = 'pjmk';


-- 4. Functions & Triggers

-- 4.1 Update timestamp otomatis
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_prodi_updated_at BEFORE UPDATE ON program_studi FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_ta_updated_at BEFORE UPDATE ON tahun_ajaran FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_mk_updated_at BEFORE UPDATE ON mata_kuliah FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_mahasiswa_updated_at BEFORE UPDATE ON mahasiswa FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_dosen_updated_at BEFORE UPDATE ON dosen FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_kelas_updated_at BEFORE UPDATE ON kelas FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_nilai_updated_at BEFORE UPDATE ON nilai FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_arsip_updated_at BEFORE UPDATE ON arsip_dokumen FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 4.2 Sinkronisasi nilai angka/huruf sesuai metode input
CREATE OR REPLACE FUNCTION fn_calculate_nilai_huruf()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.metode_input = 'angka' AND NEW.nilai_angka IS NOT NULL THEN
        IF NEW.nilai_angka >= 85 THEN NEW.nilai_huruf = 'A';
        ELSIF NEW.nilai_angka >= 75 THEN NEW.nilai_huruf = 'B+';
        ELSIF NEW.nilai_angka >= 65 THEN NEW.nilai_huruf = 'B';
        ELSIF NEW.nilai_angka >= 55 THEN NEW.nilai_huruf = 'C+';
        ELSIF NEW.nilai_angka >= 45 THEN NEW.nilai_huruf = 'C';
        ELSIF NEW.nilai_angka >= 35 THEN NEW.nilai_huruf = 'D';
        ELSE NEW.nilai_huruf = 'E';
        END IF;
    ELSIF NEW.metode_input = 'angka' THEN
        NEW.nilai_huruf = NULL;
    ELSE
        NEW.nilai_angka = NULL;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_calc_nilai_huruf
BEFORE INSERT OR UPDATE OF nilai_angka, nilai_huruf, metode_input ON nilai
FOR EACH ROW EXECUTE FUNCTION fn_calculate_nilai_huruf();


-- 5. Row Level Security (RLS)

-- Enable RLS untuk tabel utama
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE program_studi ENABLE ROW LEVEL SECURITY;
ALTER TABLE mata_kuliah ENABLE ROW LEVEL SECURITY;
ALTER TABLE kelas ENABLE ROW LEVEL SECURITY;
ALTER TABLE kelas_dosen ENABLE ROW LEVEL SECURITY;
ALTER TABLE nilai ENABLE ROW LEVEL SECURITY;
ALTER TABLE arsip_dokumen ENABLE ROW LEVEL SECURITY;

-- Helper function: check if user is admin
CREATE OR REPLACE FUNCTION is_admin() RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5.1 Profiles Policy
CREATE POLICY "Public profiles are viewable by everyone" ON profiles FOR SELECT USING (true);
CREATE POLICY "Users can insert their own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update their own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Admins have full access to profiles" ON profiles FOR ALL USING (is_admin());

-- 5.2 Admin All Access Policies (Contoh Beberapa Tabel, bisa di-apply ke semua)
CREATE POLICY "Admin All Access_Prodi" ON program_studi FOR ALL USING (is_admin());
CREATE POLICY "Admin All Access_MK" ON mata_kuliah FOR ALL USING (is_admin());
CREATE POLICY "Admin All Access_Kelas" ON kelas FOR ALL USING (is_admin());
CREATE POLICY "Admin All Access_KelasDosen" ON kelas_dosen FOR ALL USING (is_admin());
CREATE POLICY "Admin All Access_Nilai" ON nilai FOR ALL USING (is_admin());
CREATE POLICY "Admin All Access_Arsip" ON arsip_dokumen FOR ALL USING (is_admin());

-- 5.3 Dosen Policies (View only data read, write on specific access)
-- Dosen bisa melihat program studi
CREATE POLICY "Dosen read prodi" ON program_studi FOR SELECT USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'dosen'));

-- Dosen bisa melihat kelas yang ditugaskan kepada mereka
CREATE POLICY "Dosen read own kelas" ON kelas FOR SELECT 
USING (
    is_admin() OR 
    EXISTS (
        SELECT 1 FROM kelas_dosen kd 
        JOIN dosen d ON d.id = kd.dosen_id 
        WHERE kd.kelas_id = kelas.id AND d.user_id = auth.uid()
    )
);

-- Dosen bisa mengelola (CRUD) Nilai untuk kelas yang dia ajar
CREATE POLICY "Dosen read own nilai" ON nilai FOR SELECT 
USING (
    EXISTS (
        SELECT 1 FROM kelas_dosen kd 
        JOIN dosen d ON d.id = kd.dosen_id 
        WHERE kd.kelas_id = nilai.kelas_id AND d.user_id = auth.uid()
    )
);
CREATE POLICY "Dosen insert own nilai" ON nilai FOR INSERT 
WITH CHECK (
    EXISTS (
        SELECT 1 FROM kelas_dosen kd 
        JOIN dosen d ON d.id = kd.dosen_id 
        WHERE kd.kelas_id = kelas_id AND d.user_id = auth.uid()
    )
);
CREATE POLICY "Dosen update own nilai" ON nilai FOR UPDATE 
USING (
    EXISTS (
        SELECT 1 FROM kelas_dosen kd 
        JOIN dosen d ON d.id = kd.dosen_id 
        WHERE kd.kelas_id = kelas_id AND d.user_id = auth.uid()
    )
);

-- Dosen bisa mengelola arsip untuk kelas mereka
CREATE POLICY "Dosen manage arsip" ON arsip_dokumen FOR ALL 
USING (
    is_admin() OR 
    EXISTS (
        SELECT 1 FROM kelas_dosen kd 
        JOIN dosen d ON d.id = kd.dosen_id 
        WHERE kd.kelas_id = arsip_dokumen.kelas_id AND d.user_id = auth.uid()
    )
);

-- 6. Storage Bucket Configuration (pseudo-SQL/Supabase Functionality)
-- Catatan: Eksekusi ini harus via dashboard Supabase atau API karena storage.buckets di-manage oleh sistem Supabase.
/*
INSERT INTO storage.buckets (id, name, public) VALUES ('arsip_bucket', 'arsip_bucket', false);

CREATE POLICY "Admin Full Access Storage" ON storage.objects FOR ALL 
USING ( bucket_id = 'arsip_bucket' AND is_admin() );
*/


-- 7. Seed Data: Program Studi (11 Prodi)
INSERT INTO program_studi (kode, nama, jenjang) VALUES
('PPDGS-RAD', 'PPDGS Radiologi Kedokteran Gigi', 'PPDGS'),
('PPDGS-PER', 'PPDGS Periodonsia', 'PPDGS'),
('PPDGS-PRO', 'PPDGS Prostodonsia', 'PPDGS'),
('PPDGS-KON', 'PPDGS Konservasi Gigi', 'PPDGS'),
('PPDGS-KGA', 'PPDGS Kedokteran Gigi Anak', 'PPDGS'),
('PPDGS-BMM', 'PPDGS Bedah Mulut Maksilofasial', 'PPDGS'),
('PPDGS-ORT', 'PPDGS Ortodonsia', 'PPDGS'),
('PPDGS-PM', 'PPDGS Penyakit Mulut', 'PPDGS'),
('S2-MIKG', 'Magister Ilmu Kedokteran Gigi', 'S2'),
('S2-MIKG-KLIN', 'Magister Ilmu Kedokteran Gigi Klinis', 'S2'),
('S3-DIKG', 'Doktor Ilmu Kedokteran Gigi', 'S3');

```
