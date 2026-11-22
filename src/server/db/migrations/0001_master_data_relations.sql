CREATE TYPE academic.jenjang_prodi AS ENUM ('PPDGS', 'S2', 'S3');
--> statement-breakpoint
CREATE TYPE academic.semester_tipe AS ENUM ('Ganjil', 'Genap');
--> statement-breakpoint
CREATE TYPE academic.status_mahasiswa AS ENUM ('aktif', 'cuti', 'lulus', 'mengundurkan_diri');
--> statement-breakpoint
CREATE TYPE academic.peran_dosen_kelas AS ENUM ('pjmk', 'pengampu');
--> statement-breakpoint
CREATE TABLE academic.program_studi (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kode varchar(50) NOT NULL CONSTRAINT program_studi_kode_unique UNIQUE,
  nama varchar(255) NOT NULL,
  jenjang academic.jenjang_prodi NOT NULL,
  kapasitas_default integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT program_studi_kode_not_empty CHECK (length(btrim(kode)) > 0),
  CONSTRAINT program_studi_nama_not_empty CHECK (length(btrim(nama)) > 0),
  CONSTRAINT program_studi_kapasitas_positive CHECK (kapasitas_default > 0)
);
--> statement-breakpoint
CREATE TABLE academic.tahun_ajaran (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tahun_mulai integer NOT NULL,
  tahun_selesai integer NOT NULL,
  semester academic.semester_tipe NOT NULL,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tahun_ajaran_periode_semester_unique UNIQUE (tahun_mulai, tahun_selesai, semester),
  CONSTRAINT tahun_ajaran_selesai_setahun_setelah_mulai CHECK (tahun_selesai = tahun_mulai + 1)
);
--> statement-breakpoint
CREATE TABLE academic.mata_kuliah (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kode varchar(50) NOT NULL CONSTRAINT mata_kuliah_kode_unique UNIQUE,
  nama varchar(255) NOT NULL,
  program_studi_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mata_kuliah_program_studi_fk
    FOREIGN KEY (program_studi_id) REFERENCES academic.program_studi(id) ON DELETE RESTRICT,
  CONSTRAINT mata_kuliah_kode_not_empty CHECK (length(btrim(kode)) > 0),
  CONSTRAINT mata_kuliah_nama_not_empty CHECK (length(btrim(nama)) > 0)
);
--> statement-breakpoint
CREATE TABLE academic.mahasiswa (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nim varchar(20) NOT NULL CONSTRAINT mahasiswa_nim_unique UNIQUE,
  nama varchar(255) NOT NULL,
  angkatan integer NOT NULL,
  program_studi_id uuid NOT NULL,
  status academic.status_mahasiswa NOT NULL DEFAULT 'aktif',
  email varchar(255),
  no_telepon varchar(25),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mahasiswa_program_studi_fk
    FOREIGN KEY (program_studi_id) REFERENCES academic.program_studi(id) ON DELETE RESTRICT,
  CONSTRAINT mahasiswa_nim_format CHECK (nim ~ '^[[:alnum:]]{8,20}$'),
  CONSTRAINT mahasiswa_nama_not_empty CHECK (length(btrim(nama)) > 0)
);
--> statement-breakpoint
CREATE TABLE academic.dosen (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nip varchar(30) NOT NULL CONSTRAINT dosen_nip_unique UNIQUE,
  nama varchar(255) NOT NULL,
  departemen varchar(255) NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT dosen_nip_format CHECK (nip ~ '^[[:alnum:]]{8,30}$'),
  CONSTRAINT dosen_nama_not_empty CHECK (length(btrim(nama)) > 0),
  CONSTRAINT dosen_departemen_not_empty CHECK (length(btrim(departemen)) > 0)
);
--> statement-breakpoint
CREATE TABLE academic.kelas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mata_kuliah_id uuid NOT NULL,
  tahun_ajaran_id uuid NOT NULL,
  program_studi_id uuid NOT NULL,
  tahun_angkatan integer NOT NULL,
  nama_kelas varchar(100) NOT NULL,
  roster_version integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT kelas_mata_kuliah_fk
    FOREIGN KEY (mata_kuliah_id) REFERENCES academic.mata_kuliah(id) ON DELETE RESTRICT,
  CONSTRAINT kelas_tahun_ajaran_fk
    FOREIGN KEY (tahun_ajaran_id) REFERENCES academic.tahun_ajaran(id) ON DELETE RESTRICT,
  CONSTRAINT kelas_program_studi_fk
    FOREIGN KEY (program_studi_id) REFERENCES academic.program_studi(id) ON DELETE RESTRICT,
  CONSTRAINT kelas_tahun_angkatan_four_digits CHECK (tahun_angkatan BETWEEN 1000 AND 9999),
  CONSTRAINT kelas_nama_not_empty CHECK (length(btrim(nama_kelas)) > 0),
  CONSTRAINT kelas_roster_version_non_negative CHECK (roster_version >= 0)
);
--> statement-breakpoint
CREATE TABLE academic.kelas_mahasiswa (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kelas_id uuid NOT NULL,
  mahasiswa_id uuid NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT kelas_mahasiswa_kelas_fk
    FOREIGN KEY (kelas_id) REFERENCES academic.kelas(id) ON DELETE RESTRICT,
  CONSTRAINT kelas_mahasiswa_mahasiswa_fk
    FOREIGN KEY (mahasiswa_id) REFERENCES academic.mahasiswa(id) ON DELETE RESTRICT,
  CONSTRAINT kelas_mahasiswa_kelas_mahasiswa_unique UNIQUE (kelas_id, mahasiswa_id)
);
--> statement-breakpoint
CREATE TABLE academic.kelas_dosen (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kelas_id uuid NOT NULL,
  dosen_id uuid NOT NULL,
  peran academic.peran_dosen_kelas NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT kelas_dosen_kelas_fk
    FOREIGN KEY (kelas_id) REFERENCES academic.kelas(id) ON DELETE RESTRICT,
  CONSTRAINT kelas_dosen_dosen_fk
    FOREIGN KEY (dosen_id) REFERENCES academic.dosen(id) ON DELETE RESTRICT,
  CONSTRAINT kelas_dosen_kelas_dosen_peran_unique UNIQUE (kelas_id, dosen_id, peran)
);
--> statement-breakpoint
CREATE INDEX mata_kuliah_program_studi_idx ON academic.mata_kuliah (program_studi_id);
--> statement-breakpoint
CREATE INDEX mahasiswa_program_studi_angkatan_idx ON academic.mahasiswa (program_studi_id, angkatan);
--> statement-breakpoint
CREATE INDEX dosen_departemen_idx ON academic.dosen (departemen);
--> statement-breakpoint
CREATE INDEX kelas_mata_kuliah_idx ON academic.kelas (mata_kuliah_id);
--> statement-breakpoint
CREATE INDEX kelas_tahun_ajaran_idx ON academic.kelas (tahun_ajaran_id);
--> statement-breakpoint
CREATE INDEX kelas_program_studi_idx ON academic.kelas (program_studi_id);
--> statement-breakpoint
CREATE INDEX kelas_mahasiswa_mahasiswa_idx ON academic.kelas_mahasiswa (mahasiswa_id);
--> statement-breakpoint
CREATE UNIQUE INDEX kelas_dosen_one_pjmk_per_class_unique
  ON academic.kelas_dosen (kelas_id)
  WHERE peran = 'pjmk';
--> statement-breakpoint
CREATE INDEX kelas_dosen_dosen_idx ON academic.kelas_dosen (dosen_id);
--> statement-breakpoint
REVOKE ALL ON TABLE
  academic.program_studi,
  academic.tahun_ajaran,
  academic.mata_kuliah,
  academic.mahasiswa,
  academic.dosen,
  academic.kelas,
  academic.kelas_mahasiswa,
  academic.kelas_dosen
FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  academic.program_studi,
  academic.tahun_ajaran,
  academic.mata_kuliah,
  academic.mahasiswa,
  academic.dosen,
  academic.kelas,
  academic.kelas_mahasiswa,
  academic.kelas_dosen
TO app_runtime;
--> statement-breakpoint
ALTER TABLE academic.program_studi ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY program_studi_administrator_access ON academic.program_studi
  FOR ALL TO app_runtime
  USING (academic.is_current_administrator())
  WITH CHECK (academic.is_current_administrator());
--> statement-breakpoint
ALTER TABLE academic.tahun_ajaran ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY tahun_ajaran_administrator_access ON academic.tahun_ajaran
  FOR ALL TO app_runtime
  USING (academic.is_current_administrator())
  WITH CHECK (academic.is_current_administrator());
--> statement-breakpoint
ALTER TABLE academic.mata_kuliah ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY mata_kuliah_administrator_access ON academic.mata_kuliah
  FOR ALL TO app_runtime
  USING (academic.is_current_administrator())
  WITH CHECK (academic.is_current_administrator());
--> statement-breakpoint
ALTER TABLE academic.mahasiswa ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY mahasiswa_administrator_access ON academic.mahasiswa
  FOR ALL TO app_runtime
  USING (academic.is_current_administrator())
  WITH CHECK (academic.is_current_administrator());
--> statement-breakpoint
ALTER TABLE academic.dosen ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY dosen_administrator_access ON academic.dosen
  FOR ALL TO app_runtime
  USING (academic.is_current_administrator())
  WITH CHECK (academic.is_current_administrator());
--> statement-breakpoint
ALTER TABLE academic.kelas ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY kelas_administrator_access ON academic.kelas
  FOR ALL TO app_runtime
  USING (academic.is_current_administrator())
  WITH CHECK (academic.is_current_administrator());
--> statement-breakpoint
ALTER TABLE academic.kelas_mahasiswa ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY kelas_mahasiswa_administrator_access ON academic.kelas_mahasiswa
  FOR ALL TO app_runtime
  USING (academic.is_current_administrator())
  WITH CHECK (academic.is_current_administrator());
--> statement-breakpoint
ALTER TABLE academic.kelas_dosen ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY kelas_dosen_administrator_access ON academic.kelas_dosen
  FOR ALL TO app_runtime
  USING (academic.is_current_administrator())
  WITH CHECK (academic.is_current_administrator());
