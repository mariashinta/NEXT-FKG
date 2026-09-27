# Panduan Claude Code — NEXT

## Konteks Proyek

NEXT adalah aplikasi untuk mengelola operasional akademik program pascasarjana dan spesialis Fakultas Kedokteran Gigi. Sistem membantu Administrator Akademik FKG mengelola data master, kelas, peserta dan penugasan dosen, dokumen operasional, nilai, serta arsip digital.

Administrator Akademik FKG adalah satu-satunya pengguna yang login dan mengoperasikan aplikasi. Dosen, mahasiswa, dan Ketua Program Studi merupakan entitas atau pemangku kepentingan eksternal; jangan membuat portal login atau alur mandiri untuk mereka.

## Dokumen Acuan

- `docs/PRD.md` — kebutuhan produk, ruang lingkup, aturan bisnis, dan batasan teknis. Jadikan sumber utama untuk keputusan produk.
- `docs/USER_STORIES.md` dan `docs/ACCEPTANCE_CRITERIA.md` — alur pengguna dan kriteria penerimaan.
- `docs/UI_UX_SPECIFICATION.md` — panduan antarmuka.
- `docs/ARCHITECTURE.md`, `docs/DATABASE_SCHEMA.md`, dan `docs/API_SPECIFICATION.md` — panduan arsitektur dan implementasi teknis.
- `docs/SETUP_GUIDE.md` — panduan setup dan menjalankan aplikasi.

Jika dokumen teknis atau implementasi yang ada bertentangan dengan ruang lingkup dan aturan bisnis PRD, ikuti PRD dan tunjukkan konflik tersebut sebelum mengubah keputusan produk.

## Aturan Produk yang Wajib Dipertahankan

- Cakupan program studi meliputi PPDGS, S2, dan S3.
- Hanya boleh ada satu tahun ajaran/semester berstatus aktif pada satu waktu.
- Setiap NIM mahasiswa dan NIDN/NIP dosen harus unik.
- Satu kelas hanya boleh memiliki satu PJMK. Dosen pengampu dan penguji dapat lebih dari satu.
- Konversi nilai angka 0–100: A ≥ 85; B+ ≥ 75; B ≥ 65; C+ ≥ 55; C ≥ 45; D ≥ 35; E < 35.
- Arsip DHK, DHU, dan lembar nilai hanya menerima PDF, JPG/JPEG, atau PNG, dengan ukuran maksimal 5 MB per file.
- Status arsip: Pending, Uploaded, Verified, atau Rejected. Penolakan harus menyimpan catatan revisi; berkas pengganti perlu diverifikasi kembali.
- Dokumen operasional harus siap dicetak dalam ukuran A4 atau F4.

## Batasan Ruang Lingkup

Jangan menambahkan fitur di luar kebutuhan tanpa diminta. PRD secara khusus mengecualikan portal mahasiswa, portal dosen, LMS, PMB, serta penggajian atau honorarium dosen. Alur operasional dijalankan oleh Administrator Akademik FKG.

## Panduan Implementasi

- Ikuti stack yang ditetapkan: Next.js App Router, React, TypeScript, dan Supabase (PostgreSQL, Auth, serta Storage).
- Terapkan validasi pada input dan operasi server. Jaga batas akses di database dengan RLS serta constraint untuk aturan integritas yang penting; jangan mengandalkan validasi antarmuka saja.
- Lindungi data akademik dan kredensial. Jangan mengekspos secret Supabase atau melemahkan autentikasi maupun kebijakan akses.
- Gunakan pola, struktur, dan dependensi yang sudah ada di repository. Buat perubahan sekecil mungkin yang memenuhi kebutuhan dan selaraskan dokumentasi terkait bila perilaku atau skema berubah.
- Gunakan Bahasa Indonesia untuk teks antarmuka dan pesan pengguna, kecuali diminta lain.
- Untuk menjalankan server development, gunakan `bun run dev` (jangan gunakan `pnpm` untuk menjalankan aplikasi).

## Saat Menyelesaikan Perubahan

Ringkas perubahan yang dibuat, sebutkan dokumen atau area yang terdampak, dan laporkan pemeriksaan yang benar-benar dijalankan beserta hasilnya. Jangan menyatakan pemeriksaan berhasil jika belum dijalankan.
