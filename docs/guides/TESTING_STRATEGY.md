# Strategi Pengujian (Testing Strategy) NEXT

## 1. Testing Overview

### Testing Philosophy
Pendekatan pengujian NEXT mengutamakan **"Test behavior, not implementation details"**. Kami memprioritaskan pengujian pada alur kerja utama aplikasi (happy path) dan menangani error krusial. 

### Coverage Targets
- Target code coverage minimal **80%** untuk business logic (utils, custom hooks, dan Supabase services).
- Fokus utama tidak pada 100% coverage UI components, melainkan pada end-to-end functionality.

### Tools
- **Unit & Integration Testing:** Vitest, React Testing Library.
- **End-to-End (E2E) Testing:** Playwright.
- **Mocking & MSW:** Menggunakan kapabilitas bawaan Vitest untuk mock Supabase client.

---

## 2. Unit Tests

Fokus utama unit testing adalah memastikan logika murni JavaScript/TypeScript berjalan tanpa cacat sebelum diintegrasikan.

### Daftar Test Cases per Modul:
- **Utility Functions:**
  - Konversi nilai angka ke nilai huruf.
  - Validasi dan formatting NIM mahasiswa.
  - Formatting tanggal (Date ke string lokal Indonesia).
- **Validators (Zod Schemas):**
  - Schema validasi pembuatan kelas.
  - Schema validasi import mahasiswa.
- **Custom Hooks:**
  - `useAuth`: State autentikasi.
  - `useCalculateGrades`: Perhitungan total nilai akhir.

### Contoh Test Code (Vitest):
```typescript
import { describe, it, expect } from 'vitest';
import { calculateGradeLetter } from '@/utils/grades';

describe('calculateGradeLetter (BR-005)', () => {
  it('harus mengembalikan A jika nilai >= 85', () => {
    expect(calculateGradeLetter(85)).toBe('A');
    expect(calculateGradeLetter(92)).toBe('A');
  });

  it('harus mengembalikan B+ jika 75 <= nilai < 85', () => {
    expect(calculateGradeLetter(75)).toBe('B+');
    expect(calculateGradeLetter(84.9)).toBe('B+');
  });

  it('harus mengembalikan B jika 65 <= nilai < 75', () => {
    expect(calculateGradeLetter(65)).toBe('B');
    expect(calculateGradeLetter(74.9)).toBe('B');
  });

  it('harus mengembalikan C+ jika 55 <= nilai < 65', () => {
    expect(calculateGradeLetter(55)).toBe('C+');
    expect(calculateGradeLetter(64.9)).toBe('C+');
  });

  it('harus mengembalikan C jika 45 <= nilai < 55', () => {
    expect(calculateGradeLetter(45)).toBe('C');
    expect(calculateGradeLetter(54.9)).toBe('C');
  });

  it('harus mengembalikan D jika 35 <= nilai < 45', () => {
    expect(calculateGradeLetter(35)).toBe('D');
    expect(calculateGradeLetter(44.9)).toBe('D');
  });

  it('harus mengembalikan E jika nilai < 35', () => {
    expect(calculateGradeLetter(34.9)).toBe('E');
    expect(calculateGradeLetter(0)).toBe('E');
  });

  it('harus menangani nilai tidak valid (null/undefined/negatif)', () => {
    expect(calculateGradeLetter(-5)).toBe('E');
    expect(calculateGradeLetter(150)).toBe('A'); // Capped di batas atas
  });
});
```

---

## 3. Integration Tests

Menguji interaksi antar komponen dan service. Pada NEXT, ini difokuskan pada interaksi state form dan query Supabase.

### Skenario Integration:
- **Supabase Queries:** Menggunakan database khusus testing (`supabase-test-db`) untuk memastikan operasi CRUD berjalan sesuai policy RLS (Row Level Security).
- **Form Submission Flows:** Menguji form React Hook Form terintegrasi dengan validasi Zod dan Supabase API (menggunakan mock fungsi API).
- **File Upload Flows:** Memastikan state aplikasi merespons dengan benar saat file dipilih, diunggah, atau jika terjadi error jaringan.
- **Bulk Import Validation:** Menguji komponen CSV uploader, validasi data massal (misalnya baris dengan NIM duplikat akan di-flag merah).

---

## 4. End-to-End (E2E) Tests dengan Playwright

Playwright digunakan untuk menguji aplikasi dari kacamata pengguna secara keseluruhan di dalam lingkungan browser yang nyata.

### Test Scenarios:
1. **Login Flow:** Menguji form login Administrator, penanganan kredensial salah, dan redirect ke dasbor utama setelah berhasil login.
2. **CRUD Program Studi:** Menambahkan program studi baru, melakukan edit nama/kode, dan menghapusnya dari Master Data.
3. **Import Mahasiswa via CSV:** Menavigasi ke halaman mahasiswa, mengunggah file `test-mahasiswa.csv`, dan memverifikasi data muncul di tabel.
4. **Alur Manajemen Kelas:** Admin membuat kelas baru, menetapkan mata kuliah, menetapkan dosen PJMK, dan menambahkan beberapa mahasiswa ke kelas tersebut.
5. **Input Nilai:** Admin memilih metode angka atau huruf; angka divalidasi 0–100 dan dikonversi sesuai BR-005, sedangkan huruf dipilih langsung. Verifikasi bahwa perubahan hanya berlaku pada baris yang diedit dan nilai huruf langsung tidak membuat nilai angka.
6. **Export DHK/DHU:** Mengklik tombol cetak DHK dan memverifikasi bahwa unduhan file PDF dimulai dengan format nama file yang benar.
7. **Upload & Verifikasi Arsip:** Membuka tab arsip kelas, mengunggah file scan berkas fisik (mock PDF/PNG), melihat perubahan status menjadi "Uploaded", lalu melakukan verifikasi atau penolakan dengan catatan revisi.
8. **Proteksi Route & Sesi (Auth Guard):** Memastikan akses langsung ke URL halaman internal tanpa login langsung dialihkan ke halaman login, dan sesi kedaluwarsa terlindungi.

---

## 5. Test Data

- **Fixture Data:** Disimpan di dalam folder `tests/fixtures/`, berisi file statis seperti `sample-mahasiswa.csv`, `dummy-arsip.pdf`, dan respons JSON statis.
- **Factory Functions:** Menggunakan library seperti `faker.js` untuk meng-generate data palsu (mocking) secara dinamis dalam pengujian agar bervariasi.

```typescript
// Contoh Factory Function
import { faker } from '@faker-js/faker';

export const createMockMahasiswa = () => ({
  nim: faker.string.numeric(10),
  nama: faker.person.fullName(),
  prodi_id: faker.string.uuid(),
  angkatan: 2024
});
```

---

## 6. CI/CD Testing Pipeline

Pengujian dijalankan secara otomatis setiap kali ada Push atau Pull Request menggunakan GitHub Actions.

### Pipeline Workflow (GitHub Actions):
1. **Lint & Type-check (`npm run lint && npm run typecheck`)**
   Memastikan kode bebas dari error TypeScript dan masalah formatting.
2. **Unit & Integration Tests (`npm run test`)**
   Menjalankan test suit Vitest. Pipeline gagal jika ada test yang tidak lulus atau coverage di bawah target.
3. **End-to-End Tests (`npm run e2e`)**
   Menjalankan Playwright test secara headless. Dilengkapi dengan artefak (videos & screenshots) jika ada test yang gagal (on-failure).
