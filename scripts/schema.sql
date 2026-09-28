-- ====================================================================
-- SCHEMA NEXT: Sistem Manajemen Operasional Akademik Pascasarjana & Spesialis FKG
-- Sumber: docs/architecture/DATABASE_SCHEMA.md & docs/requirements/PRD.md
-- ====================================================================

-- 1. ENUM TYPES
CREATE TYPE user_role AS ENUM ('admin', 'dosen');
CREATE TYPE jenjang_prodi AS ENUM ('PPDGS', 'S2', 'S3');
CREATE TYPE semester_tipe AS ENUM ('Ganjil', 'Genap');
CREATE TYPE status_mahasiswa AS ENUM ('aktif', 'cuti', 'lulus', 'mengundurkan_diri');
CREATE TYPE status_kepegawaian_dosen AS ENUM ('PNS', 'non_PNS', 'kontrak');
CREATE TYPE status_kelas AS ENUM ('draft', 'aktif', 'selesai');
CREATE TYPE peran_dosen_kelas AS ENUM ('pjmk', 'pengampu', 'penguji');
CREATE TYPE jenis_dokumen_arsip AS ENUM ('dhk', 'dhu', 'nilai');
CREATE TYPE status_dokumen AS ENUM ('pending', 'uploaded', 'verified', 'rejected');

-- 2. TABLES

-- 2.1. profiles (Extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    role user_role DEFAULT 'admin'::user_role NOT NULL,
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2.2. program_studi
CREATE TABLE IF NOT EXISTS program_studi (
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
CREATE TABLE IF NOT EXISTS tahun_ajaran (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tahun_mulai INT NOT NULL,
    tahun_selesai INT NOT NULL,
    semester semester_tipe NOT NULL,
    is_active BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2.4. mata_kuliah
CREATE TABLE IF NOT EXISTS mata_kuliah (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kode VARCHAR(50) UNIQUE NOT NULL,
    nama VARCHAR(255) NOT NULL,
    sks INT NOT NULL CHECK (sks >= 1 AND sks <= 12),
    program_studi_id UUID REFERENCES program_studi(id) ON DELETE RESTRICT,
    deskripsi TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2.5. mahasiswa
CREATE TABLE IF NOT EXISTS mahasiswa (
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

-- 2.6. dosen
CREATE TABLE IF NOT EXISTS dosen (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nidn_nip VARCHAR(100) UNIQUE NOT NULL,
    nama VARCHAR(255) NOT NULL,
    gelar_depan VARCHAR(50),
    gelar_belakang VARCHAR(50),
    status_kepegawaian status_kepegawaian_dosen DEFAULT 'PNS',
    bidang_keahlian VARCHAR(255),
    email VARCHAR(255),
    no_telepon VARCHAR(50),
    user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2.7. kelas
CREATE TABLE IF NOT EXISTS kelas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mata_kuliah_id UUID REFERENCES mata_kuliah(id) ON DELETE CASCADE NOT NULL,
    tahun_ajaran_id UUID REFERENCES tahun_ajaran(id) ON DELETE CASCADE NOT NULL,
    program_studi_id UUID REFERENCES program_studi(id) ON DELETE CASCADE NOT NULL,
    nama_kelas VARCHAR(50) NOT NULL,
    kapasitas INT NOT NULL DEFAULT 30,
    status status_kelas DEFAULT 'draft',
    catatan TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(mata_kuliah_id, tahun_ajaran_id, nama_kelas)
);

-- 2.8. kelas_mahasiswa
CREATE TABLE IF NOT EXISTS kelas_mahasiswa (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kelas_id UUID REFERENCES kelas(id) ON DELETE CASCADE NOT NULL,
    mahasiswa_id UUID REFERENCES mahasiswa(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(kelas_id, mahasiswa_id)
);

-- 2.9. kelas_dosen
CREATE TABLE IF NOT EXISTS kelas_dosen (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kelas_id UUID REFERENCES kelas(id) ON DELETE CASCADE NOT NULL,
    dosen_id UUID REFERENCES dosen(id) ON DELETE CASCADE NOT NULL,
    peran peran_dosen_kelas NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(kelas_id, dosen_id, peran)
);

-- 2.10. nilai
CREATE TABLE IF NOT EXISTS nilai (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kelas_id UUID REFERENCES kelas(id) ON DELETE CASCADE NOT NULL,
    mahasiswa_id UUID REFERENCES mahasiswa(id) ON DELETE CASCADE NOT NULL,
    nilai_angka DECIMAL(5,2) CHECK (nilai_angka >= 0 AND nilai_angka <= 100),
    nilai_huruf VARCHAR(5),
    catatan TEXT,
    input_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(kelas_id, mahasiswa_id)
);

-- 2.11. arsip_dokumen
CREATE TABLE IF NOT EXISTS arsip_dokumen (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kelas_id UUID REFERENCES kelas(id) ON DELETE CASCADE NOT NULL,
    jenis_dokumen jenis_dokumen_arsip NOT NULL,
    file_url TEXT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_size INT CHECK (file_size <= 5242880) NOT NULL,
    file_type VARCHAR(100) NOT NULL,
    status status_dokumen DEFAULT 'pending',
    uploaded_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    verified_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    verified_at TIMESTAMPTZ,
    catatan_verifikasi TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. INDEXES
CREATE INDEX IF NOT EXISTS idx_mahasiswa_nim ON mahasiswa(nim);
CREATE INDEX IF NOT EXISTS idx_dosen_nidn_nip ON dosen(nidn_nip);
CREATE INDEX IF NOT EXISTS idx_mata_kuliah_kode ON mata_kuliah(kode);
CREATE INDEX IF NOT EXISTS idx_kelas_ta_mk ON kelas(tahun_ajaran_id, mata_kuliah_id);
CREATE INDEX IF NOT EXISTS idx_kelas_dosen_kelas_id ON kelas_dosen(kelas_id);
CREATE INDEX IF NOT EXISTS idx_kelas_mahasiswa_kelas_id ON kelas_mahasiswa(kelas_id);
CREATE INDEX IF NOT EXISTS idx_nilai_kelas_mahasiswa ON nilai(kelas_id, mahasiswa_id);

-- Enforce maksimal 1 PJMK per kelas
CREATE UNIQUE INDEX IF NOT EXISTS trg_enforce_one_pjmk ON kelas_dosen (kelas_id) WHERE peran = 'pjmk';

-- 4. FUNCTIONS & TRIGGERS

-- 4.1 Update timestamp otomatis
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_prodi_updated_at ON program_studi;
CREATE TRIGGER update_prodi_updated_at BEFORE UPDATE ON program_studi FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_ta_updated_at ON tahun_ajaran;
CREATE TRIGGER update_ta_updated_at BEFORE UPDATE ON tahun_ajaran FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_mk_updated_at ON mata_kuliah;
CREATE TRIGGER update_mk_updated_at BEFORE UPDATE ON mata_kuliah FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_mahasiswa_updated_at ON mahasiswa;
CREATE TRIGGER update_mahasiswa_updated_at BEFORE UPDATE ON mahasiswa FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_dosen_updated_at ON dosen;
CREATE TRIGGER update_dosen_updated_at BEFORE UPDATE ON dosen FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_kelas_updated_at ON kelas;
CREATE TRIGGER update_kelas_updated_at BEFORE UPDATE ON kelas FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_nilai_updated_at ON nilai;
CREATE TRIGGER update_nilai_updated_at BEFORE UPDATE ON nilai FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_arsip_updated_at ON arsip_dokumen;
CREATE TRIGGER update_arsip_updated_at BEFORE UPDATE ON arsip_dokumen FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 4.2 Auto calculate nilai_huruf (BR-005)
CREATE OR REPLACE FUNCTION fn_calculate_nilai_huruf()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.nilai_angka IS NOT NULL THEN
        IF NEW.nilai_angka >= 85 THEN NEW.nilai_huruf = 'A';
        ELSIF NEW.nilai_angka >= 75 THEN NEW.nilai_huruf = 'B+';
        ELSIF NEW.nilai_angka >= 65 THEN NEW.nilai_huruf = 'B';
        ELSIF NEW.nilai_angka >= 55 THEN NEW.nilai_huruf = 'C+';
        ELSIF NEW.nilai_angka >= 45 THEN NEW.nilai_huruf = 'C';
        ELSIF NEW.nilai_angka >= 35 THEN NEW.nilai_huruf = 'D';
        ELSE NEW.nilai_huruf = 'E';
        END IF;
    ELSE
        NEW.nilai_huruf = NULL;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_calc_nilai_huruf ON nilai;
CREATE TRIGGER trg_calc_nilai_huruf
BEFORE INSERT OR UPDATE OF nilai_angka ON nilai
FOR EACH ROW EXECUTE FUNCTION fn_calculate_nilai_huruf();

-- 4.3 Enforce single active tahun ajaran (BR-003)
CREATE OR REPLACE FUNCTION fn_enforce_single_active_ta()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.is_active = TRUE THEN
        UPDATE tahun_ajaran SET is_active = FALSE WHERE id <> NEW.id AND is_active = TRUE;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_single_active_ta ON tahun_ajaran;
CREATE TRIGGER trg_single_active_ta
BEFORE INSERT OR UPDATE OF is_active ON tahun_ajaran
FOR EACH ROW
WHEN (NEW.is_active = TRUE)
EXECUTE FUNCTION fn_enforce_single_active_ta();

-- 5. ROW LEVEL SECURITY (RLS)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE program_studi ENABLE ROW LEVEL SECURITY;
ALTER TABLE tahun_ajaran ENABLE ROW LEVEL SECURITY;
ALTER TABLE mata_kuliah ENABLE ROW LEVEL SECURITY;
ALTER TABLE mahasiswa ENABLE ROW LEVEL SECURITY;
ALTER TABLE dosen ENABLE ROW LEVEL SECURITY;
ALTER TABLE kelas ENABLE ROW LEVEL SECURITY;
ALTER TABLE kelas_mahasiswa ENABLE ROW LEVEL SECURITY;
ALTER TABLE kelas_dosen ENABLE ROW LEVEL SECURITY;
ALTER TABLE nilai ENABLE ROW LEVEL SECURITY;
ALTER TABLE arsip_dokumen ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION is_admin() RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Policies for Authenticated Admin
CREATE POLICY "Admin All Access Profiles" ON profiles FOR ALL USING (is_admin() OR auth.uid() = id);
CREATE POLICY "Admin All Access Prodi" ON program_studi FOR ALL USING (is_admin());
CREATE POLICY "Admin All Access TA" ON tahun_ajaran FOR ALL USING (is_admin());
CREATE POLICY "Admin All Access MK" ON mata_kuliah FOR ALL USING (is_admin());
CREATE POLICY "Admin All Access Mahasiswa" ON mahasiswa FOR ALL USING (is_admin());
CREATE POLICY "Admin All Access Dosen" ON dosen FOR ALL USING (is_admin());
CREATE POLICY "Admin All Access Kelas" ON kelas FOR ALL USING (is_admin());
CREATE POLICY "Admin All Access KelasMhs" ON kelas_mahasiswa FOR ALL USING (is_admin());
CREATE POLICY "Admin All Access KelasDosen" ON kelas_dosen FOR ALL USING (is_admin());
CREATE POLICY "Admin All Access Nilai" ON nilai FOR ALL USING (is_admin());
CREATE POLICY "Admin All Access Arsip" ON arsip_dokumen FOR ALL USING (is_admin());
