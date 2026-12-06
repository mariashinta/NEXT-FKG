CREATE TYPE academic.jenis_arsip AS ENUM ('dhk', 'dhun');
--> statement-breakpoint
CREATE TYPE academic.operasi_arsip AS ENUM ('upload', 'delete');
--> statement-breakpoint
CREATE TYPE academic.status_operasi_arsip AS ENUM ('pending', 'succeeded', 'failed');
--> statement-breakpoint
CREATE TABLE academic.arsip_dokumen (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kelas_id uuid NOT NULL,
  jenis_dokumen academic.jenis_arsip NOT NULL,
  object_key text NOT NULL CONSTRAINT arsip_dokumen_object_key_unique UNIQUE,
  file_name varchar(255) NOT NULL,
  file_size integer NOT NULL,
  file_type text NOT NULL,
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT arsip_dokumen_kelas_fk
    FOREIGN KEY (kelas_id) REFERENCES academic.kelas(id) ON DELETE RESTRICT,
  CONSTRAINT arsip_dokumen_uploaded_by_fk
    FOREIGN KEY (uploaded_by) REFERENCES academic.profiles(id) ON DELETE SET NULL,
  CONSTRAINT arsip_dokumen_object_key_not_empty CHECK (length(btrim(object_key)) > 0),
  CONSTRAINT arsip_dokumen_file_name_not_empty CHECK (length(btrim(file_name)) > 0),
  CONSTRAINT arsip_dokumen_file_size_range CHECK (file_size BETWEEN 1 AND 5242880),
  CONSTRAINT arsip_dokumen_file_type_allowed
    CHECK (file_type IN ('application/pdf', 'image/jpeg', 'image/png'))
);
--> statement-breakpoint
CREATE TABLE academic.arsip_operasi (
  id uuid CONSTRAINT arsip_operasi_id_pk PRIMARY KEY,
  kelas_id uuid NOT NULL,
  actor_id uuid,
  operation academic.operasi_arsip NOT NULL,
  archive_id uuid NOT NULL,
  jenis_dokumen academic.jenis_arsip NOT NULL,
  object_key text NOT NULL,
  filename varchar(255),
  content_type text,
  size_bytes integer,
  content_sha256 char(64),
  state academic.status_operasi_arsip NOT NULL DEFAULT 'pending',
  last_error_code text,
  next_attempt_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT arsip_operasi_kelas_fk
    FOREIGN KEY (kelas_id) REFERENCES academic.kelas(id) ON DELETE RESTRICT,
  CONSTRAINT arsip_operasi_actor_fk
    FOREIGN KEY (actor_id) REFERENCES academic.profiles(id) ON DELETE SET NULL,
  CONSTRAINT arsip_operasi_object_key_not_empty CHECK (length(btrim(object_key)) > 0),
  CONSTRAINT arsip_operasi_upload_payload_complete CHECK (
    (
      operation = 'upload'
      AND filename IS NOT NULL
      AND length(btrim(filename)) > 0
      AND content_type IS NOT NULL
      AND content_type IN ('application/pdf', 'image/jpeg', 'image/png')
      AND size_bytes IS NOT NULL
      AND size_bytes BETWEEN 1 AND 5242880
      AND content_sha256 IS NOT NULL
      AND content_sha256 ~ '^[0-9a-f]{64}$'
    )
    OR (
      operation = 'delete'
      AND filename IS NULL
      AND content_type IS NULL
      AND size_bytes IS NULL
      AND content_sha256 IS NULL
    )
  ),
  CONSTRAINT arsip_operasi_error_code_not_empty
    CHECK (last_error_code IS NULL OR length(btrim(last_error_code)) > 0)
);
--> statement-breakpoint
CREATE TABLE academic.arsip_ringkasan_kelas (
  kelas_id uuid PRIMARY KEY,
  last_changed_at timestamptz NOT NULL,
  CONSTRAINT arsip_ringkasan_kelas_kelas_fk
    FOREIGN KEY (kelas_id) REFERENCES academic.kelas(id) ON DELETE RESTRICT
);
--> statement-breakpoint
CREATE INDEX arsip_dokumen_history_idx
  ON academic.arsip_dokumen (kelas_id, jenis_dokumen, created_at DESC, id DESC);
--> statement-breakpoint
CREATE INDEX arsip_operasi_recovery_schedule_idx
  ON academic.arsip_operasi (state, next_attempt_at);
--> statement-breakpoint
CREATE INDEX arsip_operasi_kelas_idx
  ON academic.arsip_operasi (kelas_id);
--> statement-breakpoint
CREATE UNIQUE INDEX arsip_operasi_one_pending_delete_per_archive_unique
  ON academic.arsip_operasi (archive_id)
  WHERE operation = 'delete' AND state = 'pending';
--> statement-breakpoint
REVOKE ALL ON TYPE
  academic.jenis_arsip,
  academic.operasi_arsip,
  academic.status_operasi_arsip
FROM PUBLIC;
--> statement-breakpoint
GRANT USAGE ON TYPE
  academic.jenis_arsip,
  academic.operasi_arsip,
  academic.status_operasi_arsip
TO app_runtime, app_archive_reconciler;
--> statement-breakpoint
REVOKE ALL ON TABLE
  academic.arsip_dokumen,
  academic.arsip_operasi,
  academic.arsip_ringkasan_kelas
FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE academic.arsip_dokumen TO app_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE academic.arsip_operasi TO app_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE academic.arsip_ringkasan_kelas TO app_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA academic TO app_archive_reconciler;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE academic.arsip_dokumen TO app_archive_reconciler;
--> statement-breakpoint
GRANT SELECT, UPDATE ON TABLE academic.arsip_operasi TO app_archive_reconciler;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE academic.arsip_ringkasan_kelas TO app_archive_reconciler;
--> statement-breakpoint
ALTER TABLE academic.arsip_dokumen ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE academic.arsip_operasi ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE academic.arsip_ringkasan_kelas ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY arsip_dokumen_administrator_access ON academic.arsip_dokumen
  FOR ALL TO app_runtime
  USING (academic.is_current_administrator())
  WITH CHECK (academic.is_current_administrator());
--> statement-breakpoint
CREATE POLICY arsip_operasi_administrator_access ON academic.arsip_operasi
  FOR ALL TO app_runtime
  USING (academic.is_current_administrator())
  WITH CHECK (academic.is_current_administrator());
--> statement-breakpoint
CREATE POLICY arsip_ringkasan_kelas_administrator_access ON academic.arsip_ringkasan_kelas
  FOR ALL TO app_runtime
  USING (academic.is_current_administrator())
  WITH CHECK (academic.is_current_administrator());
--> statement-breakpoint
CREATE POLICY arsip_dokumen_reconciler_access ON academic.arsip_dokumen
  FOR ALL TO app_archive_reconciler
  USING (true)
  WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY arsip_operasi_reconciler_access ON academic.arsip_operasi
  FOR ALL TO app_archive_reconciler
  USING (true)
  WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY arsip_ringkasan_kelas_reconciler_access ON academic.arsip_ringkasan_kelas
  FOR ALL TO app_archive_reconciler
  USING (true)
  WITH CHECK (true);
