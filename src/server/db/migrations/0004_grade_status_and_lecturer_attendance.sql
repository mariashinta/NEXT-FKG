CREATE TYPE academic.status_nilai AS ENUM ('belum_input', 'sementara', 'final');
--> statement-breakpoint
CREATE TABLE academic.nilai_status (
  kelas_id uuid NOT NULL,
  mahasiswa_id uuid NOT NULL,
  status academic.status_nilai NOT NULL DEFAULT 'belum_input',
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT nilai_status_pkey PRIMARY KEY (kelas_id, mahasiswa_id),
  CONSTRAINT nilai_status_kelas_mahasiswa_fk
    FOREIGN KEY (kelas_id, mahasiswa_id)
    REFERENCES academic.kelas_mahasiswa (kelas_id, mahasiswa_id)
    ON DELETE RESTRICT,
  CONSTRAINT nilai_status_updated_by_fk
    FOREIGN KEY (updated_by)
    REFERENCES academic.profiles (id)
    ON DELETE SET NULL
);
--> statement-breakpoint
REVOKE ALL ON TYPE academic.status_nilai FROM PUBLIC;
--> statement-breakpoint
GRANT USAGE ON TYPE academic.status_nilai TO app_runtime;
--> statement-breakpoint
REVOKE ALL ON TABLE academic.nilai_status FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE academic.nilai_status TO app_runtime;
--> statement-breakpoint
ALTER TABLE academic.nilai_status ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY nilai_status_administrator_access ON academic.nilai_status
  FOR ALL TO app_runtime
  USING (academic.is_current_administrator())
  WITH CHECK (academic.is_current_administrator());
--> statement-breakpoint
CREATE TABLE academic.kehadiran_dosen_scan (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kelas_id uuid NOT NULL,
  object_key text NOT NULL,
  file_name varchar(255) NOT NULL,
  file_size integer NOT NULL,
  file_type text NOT NULL,
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT kehadiran_dosen_scan_object_key_unique UNIQUE (object_key),
  CONSTRAINT kehadiran_dosen_scan_kelas_fk
    FOREIGN KEY (kelas_id) REFERENCES academic.kelas (id) ON DELETE RESTRICT,
  CONSTRAINT kehadiran_dosen_scan_uploaded_by_fk
    FOREIGN KEY (uploaded_by) REFERENCES academic.profiles (id) ON DELETE SET NULL,
  CONSTRAINT kehadiran_dosen_scan_object_key_not_empty CHECK (length(btrim(object_key)) > 0),
  CONSTRAINT kehadiran_dosen_scan_file_name_not_empty CHECK (length(btrim(file_name)) > 0),
  CONSTRAINT kehadiran_dosen_scan_file_size_range CHECK (file_size BETWEEN 1 AND 5242880),
  CONSTRAINT kehadiran_dosen_scan_file_type_allowed
    CHECK (file_type IN ('application/pdf', 'image/jpeg', 'image/png'))
);
--> statement-breakpoint
CREATE INDEX kehadiran_dosen_scan_history_idx
  ON academic.kehadiran_dosen_scan (kelas_id, created_at DESC, id DESC);
--> statement-breakpoint
CREATE TABLE academic.kehadiran_dosen (
  kelas_id uuid NOT NULL,
  dosen_id uuid NOT NULL,
  jumlah_hadir integer,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT kehadiran_dosen_pkey PRIMARY KEY (kelas_id, dosen_id),
  CONSTRAINT kehadiran_dosen_kelas_fk
    FOREIGN KEY (kelas_id) REFERENCES academic.kelas (id) ON DELETE RESTRICT,
  CONSTRAINT kehadiran_dosen_dosen_fk
    FOREIGN KEY (dosen_id) REFERENCES academic.dosen (id) ON DELETE RESTRICT,
  CONSTRAINT kehadiran_dosen_updated_by_fk
    FOREIGN KEY (updated_by) REFERENCES academic.profiles (id) ON DELETE SET NULL,
  CONSTRAINT kehadiran_dosen_jumlah_hadir_non_negative
    CHECK (jumlah_hadir IS NULL OR jumlah_hadir >= 0)
);
--> statement-breakpoint
CREATE INDEX kehadiran_dosen_dosen_idx ON academic.kehadiran_dosen (dosen_id);
--> statement-breakpoint
REVOKE ALL ON TABLE academic.kehadiran_dosen_scan, academic.kehadiran_dosen FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE academic.kehadiran_dosen_scan TO app_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE academic.kehadiran_dosen TO app_runtime;
--> statement-breakpoint
ALTER TABLE academic.kehadiran_dosen_scan ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE academic.kehadiran_dosen ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY kehadiran_dosen_scan_administrator_access ON academic.kehadiran_dosen_scan
  FOR ALL TO app_runtime
  USING (academic.is_current_administrator())
  WITH CHECK (academic.is_current_administrator());
--> statement-breakpoint
CREATE POLICY kehadiran_dosen_administrator_access ON academic.kehadiran_dosen
  FOR ALL TO app_runtime
  USING (academic.is_current_administrator())
  WITH CHECK (academic.is_current_administrator());
