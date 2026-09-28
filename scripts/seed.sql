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

-- 2. Tahun Ajaran & Semester Aktif (Mendukung Multi-Aktif)
INSERT INTO tahun_ajaran (tahun_mulai, tahun_selesai, semester, is_active) VALUES
(2026, 2027, 'Ganjil', TRUE),
(2025, 2026, 'Genap', FALSE)
ON CONFLICT DO NOTHING;

-- 3. Contoh Master Mata Kuliah (Tanpa SKS)
INSERT INTO mata_kuliah (kode, nama, program_studi_id, deskripsi) VALUES
('MK-IKG-201', 'Metodologi Penelitian Lanjut', (SELECT id FROM program_studi WHERE kode = 'S2-MIKG'), 'Metodologi penelitian kualitatif dan kuantitatif kedokteran gigi.'),
('MK-IKG-202', 'Biostatistika Kedokteran Gigi', (SELECT id FROM program_studi WHERE kode = 'S2-MIKG'), 'Analisis data biomedis dan epidemiologi kedokteran gigi.'),
('MK-KON-101', 'Konservasi Gigi Lanjut I', (SELECT id FROM program_studi WHERE kode = 'PPDGS-KON'), 'Prinsip endodonsia dan restorasi estetik lanjut.'),
('MK-DIKG-301', 'Filsafat Ilmu Kedokteran Gigi', (SELECT id FROM program_studi WHERE kode = 'S3-DIKG'), 'Kajian filsafat, etika penelitian, dan bioetika kedokteran gigi.')
ON CONFLICT (kode) DO NOTHING;

-- 4. Contoh Master Dosen (NIP, Nama, Departemen)
INSERT INTO dosen (nip, nama, departemen, email) VALUES
('197808122003121002', 'drg. R. Aditya, Sp.KG, M.Kes', 'Konservasi Gigi', 'aditya@fkg.ac.id'),
('197905122006042003', 'drg. Maya Putri, Sp.KG', 'Konservasi Gigi', 'maya.putri@fkg.ac.id'),
('196502191990021001', 'Prof. Dr. Budi Santosa, M.Sc', 'Biologi Oral', 'budi.santosa@fkg.ac.id'),
('198204152008122001', 'drg. Siti Rahma, M.Kes', 'Periodonsia', 'siti.rahma@fkg.ac.id')
ON CONFLICT (nip) DO NOTHING;
