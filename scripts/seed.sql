-- ====================================================================
-- SEED DATA NEXT: Inisialisasi Data Master Awal FKG
-- ====================================================================

-- 1. Program Studi (11 Program Studi Pascasarjana & Spesialis FKG)
INSERT INTO program_studi (kode, nama, jenjang, kapasitas_default) VALUES
('PPDGS-RAD', 'PPDGS Radiologi Kedokteran Gigi', 'PPDGS', 10),
('PPDGS-PER', 'PPDGS Periodonsia', 'PPDGS', 12),
('PPDGS-PRO', 'PPDGS Prostodonsia', 'PPDGS', 15),
('PPDGS-KON', 'PPDGS Konservasi Gigi', 'PPDGS', 18),
('PPDGS-KGA', 'PPDGS Kedokteran Gigi Anak', 'PPDGS', 12),
('PPDGS-BMM', 'PPDGS Bedah Mulut Maksilofasial', 'PPDGS', 10),
('PPDGS-ORT', 'PPDGS Ortodonsia', 'PPDGS', 15),
('PPDGS-PM', 'PPDGS Penyakit Mulut', 'PPDGS', 10),
('S2-MIKG', 'Magister Ilmu Kedokteran Gigi', 'S2', 30),
('S2-MIKG-KLIN', 'Magister Ilmu Kedokteran Gigi Klinis', 'S2', 25),
('S3-DIKG', 'Doktor Ilmu Kedokteran Gigi', 'S3', 20)
ON CONFLICT (kode) DO NOTHING;

-- 2. Tahun Ajaran & Semester Aktif
INSERT INTO tahun_ajaran (tahun_mulai, tahun_selesai, semester, is_active) VALUES
(2026, 2027, 'Ganjil', TRUE)
ON CONFLICT DO NOTHING;

-- 3. Contoh Master Mata Kuliah
INSERT INTO mata_kuliah (kode, nama, sks, program_studi_id, deskripsi) VALUES
('MK-IKG-201', 'Metodologi Penelitian Lanjut', 3, (SELECT id FROM program_studi WHERE kode = 'S2-MIKG'), 'Metodologi penelitian kualitatif dan kuantitatif kedokteran gigi.'),
('MK-IKG-202', 'Biostatistika Kedokteran Gigi', 2, (SELECT id FROM program_studi WHERE kode = 'S2-MIKG'), 'Analisis data biomedis dan epidemiologi kedokteran gigi.'),
('MK-KON-101', 'Konservasi Gigi Lanjut I', 4, (SELECT id FROM program_studi WHERE kode = 'PPDGS-KON'), 'Prinsip endodonsia dan restorasi estetik lanjut.'),
('MK-DIKG-301', 'Filsafat Ilmu Kedokteran Gigi', 2, (SELECT id FROM program_studi WHERE kode = 'S3-DIKG'), 'Kajian filsafat, etika penelitian, dan bioetika kedokteran gigi.')
ON CONFLICT (kode) DO NOTHING;

-- 4. Contoh Master Dosen
INSERT INTO dosen (nidn_nip, nama, gelar_depan, gelar_belakang, status_kepegawaian, bidang_keahlian, email) VALUES
('0012057801', 'Ahmad Fauzi', 'Prof. Dr. drg.', 'Sp.KG(K)., Ph.D.', 'PNS', 'Konservasi Gigi Lanjut', 'ahmad.fauzi@fkg.ac.id'),
('0015088202', 'Maya Putri', 'drg.', 'Sp.Perio(K).', 'non_PNS', 'Periodonsia Klinis', 'maya.putri@fkg.ac.id'),
('0023017503', 'R. Aditya Wardhana', 'Dr. drg.', 'M.Kes.', 'PNS', 'Metodologi Riset', 'aditya.w@fkg.ac.id')
ON CONFLICT (nidn_nip) DO NOTHING;
