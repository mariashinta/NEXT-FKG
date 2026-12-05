CREATE TYPE academic.metode_nilai AS ENUM ('angka', 'huruf');
--> statement-breakpoint
CREATE TYPE academic.nilai_huruf AS ENUM ('A', 'B+', 'B', 'C+', 'C', 'D', 'E');
--> statement-breakpoint
CREATE TABLE academic.nilai (
  kelas_id uuid NOT NULL,
  mahasiswa_id uuid NOT NULL,
  metode_input academic.metode_nilai NOT NULL,
  nilai_angka numeric(5, 2),
  nilai_huruf academic.nilai_huruf NOT NULL,
  input_by uuid,
  revision integer NOT NULL DEFAULT 1,
  CONSTRAINT nilai_pkey PRIMARY KEY (kelas_id, mahasiswa_id),
  CONSTRAINT nilai_kelas_mahasiswa_fk
    FOREIGN KEY (kelas_id, mahasiswa_id)
    REFERENCES academic.kelas_mahasiswa (kelas_id, mahasiswa_id)
    ON DELETE RESTRICT,
  CONSTRAINT nilai_input_by_fk
    FOREIGN KEY (input_by)
    REFERENCES academic.profiles (id)
    ON DELETE SET NULL,
  CONSTRAINT nilai_nilai_angka_range CHECK (nilai_angka BETWEEN 0 AND 100),
  CONSTRAINT nilai_metode_nilai_angka_consistent CHECK (
    (metode_input = 'angka' AND nilai_angka IS NOT NULL)
    OR (metode_input = 'huruf' AND nilai_angka IS NULL)
  ),
  CONSTRAINT nilai_revision_positive CHECK (revision > 0),
  CONSTRAINT nilai_angka_huruf_consistent CHECK (
    metode_input <> 'angka' OR nilai_huruf = (
      CASE
        WHEN nilai_angka >= 85 THEN 'A'
        WHEN nilai_angka >= 75 THEN 'B+'
        WHEN nilai_angka >= 65 THEN 'B'
        WHEN nilai_angka >= 55 THEN 'C+'
        WHEN nilai_angka >= 45 THEN 'C'
        WHEN nilai_angka >= 35 THEN 'D'
        ELSE 'E'
      END
    )::academic.nilai_huruf
  )
);
--> statement-breakpoint
REVOKE ALL ON TYPE academic.metode_nilai, academic.nilai_huruf FROM PUBLIC;
--> statement-breakpoint
GRANT USAGE ON TYPE academic.metode_nilai, academic.nilai_huruf TO app_runtime;
--> statement-breakpoint
REVOKE ALL ON TABLE academic.nilai FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE academic.nilai TO app_runtime;
--> statement-breakpoint
ALTER TABLE academic.nilai ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY nilai_administrator_access ON academic.nilai
  FOR ALL TO app_runtime
  USING (academic.is_current_administrator())
  WITH CHECK (academic.is_current_administrator());
