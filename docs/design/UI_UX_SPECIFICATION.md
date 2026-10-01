# Spesifikasi UI/UX NEXT
*(Sistem Manajemen Operasional Akademik Pascasarjana & Spesialis Kedokteran Gigi)*

**Tech Stack:** Next.js 14+ App Router, Supabase, Tailwind CSS, shadcn/ui

## 1. Design System

### Color Palette
- **Primary:** Biru Tua Akademik (`#1e3a5f`) - Digunakan untuk elemen utama, header, dan interaksi primer.
- **Secondary:** Biru Terang (`#2d6a9f`) - Digunakan untuk elemen sekunder dan hover state.
- **Accent:** Emas (`#e8b931`) - Digunakan untuk highlight, badge penting, atau elemen aktif.
- **Success:** Hijau (`#22c55e`) - Digunakan untuk status berhasil, notifikasi sukses.
- **Warning:** Kuning/Oranye (`#f59e0b`) - Digunakan untuk peringatan atau status tertunda.
- **Error:** Merah (`#ef4444`) - Digunakan untuk error, pesan kesalahan, dan aksi destruktif.
- **Background:** Abu-abu Terang (`#f8fafc`) - Latar belakang utama aplikasi.
- **Surface:** Putih (`#ffffff`) - Latar belakang komponen seperti card, modal, dan dropdown.

### Typography
- **Font Family:** Inter (Sans-serif)
- **Headings:**
  - H1: 32px (2rem), Bold (700)
  - H2: 24px (1.5rem), Semi-Bold (600)
  - H3: 20px (1.25rem), Medium (500)
  - H4: 16px (1rem), Medium (500)
- **Body Text:**
  - Base: 14px (0.875rem), Regular (400)
  - Small: 12px (0.75rem), Regular (400)

### Spacing System (4px Base)
- Digunakan secara konsisten dengan Tailwind classes (misal: `p-1` = 4px, `p-2` = 8px, `p-4` = 16px, `p-6` = 24px).

### Border Radius Conventions
- **Small (`rounded-sm`):** 4px (untuk checkbox, badge)
- **Base (`rounded`):** 6px (untuk input, button)
- **Medium (`rounded-md`):** 8px (untuk card kecil, dropdown)
- **Large (`rounded-lg`):** 12px (untuk modal, card utama)

### Shadow Levels
- **Sm (`shadow-sm`):** Untuk button dan input.
- **Base (`shadow`):** Untuk card dan elemen permukaan dasar.
- **Md (`shadow-md`):** Untuk dropdown dan popover.
- **Lg (`shadow-lg`):** Untuk modal dan dialog.

### Component Styling Conventions untuk shadcn/ui
- Komponen shadcn/ui akan di-customize dengan mengupdate file `tailwind.config.ts` untuk menggunakan CSS variables sesuai dengan color palette di atas.
- Border radius global diset ke `0.5rem` (8px).

---

## 2. Layout Structure

### Sidebar Navigation (Collapsible)
- **Operasional** (grup menu pertama setelah logo)
  - Daftar Hadir Kuliah (DHK)
  - Daftar Hadir Ujian (DHU)
  - Input Nilai
  - Formulir Nilai
- **Workspace**
  - Dashboard
  - Manajemen Kelas
  - Arsip Digital
- **Data Master** (Submenu)
  - Program Studi
  - Tahun Ajaran
  - Mata Kuliah
  - Mahasiswa
  - Dosen
- **Pelaporan**
  - Rekapitulasi Arsip
  - Pengaturan

### Header
- User Info (Avatar, Nama, Role)
- Semester Aktif Badge (misal: "Semester Ganjil 2024/2025")
- Notifications Icon dengan unread badge.

### Breadcrumb Navigation
- Terletak di bawah header, menampilkan path halaman saat ini (misal: Home / Master Data / Mahasiswa).

### Content Area
- Maksimal lebar (max-width): `1280px` (`max-w-screen-xl`).
- Padding: `16px` pada mobile, `24px` pada desktop.

---

## 3. Page Specifications

### Dashboard
- **Statistik Cards:** Menampilkan metrik utama seperti Total Mahasiswa, Total Dosen, Total Kelas Aktif, dan Kelengkapan Arsip (%).
- **Chart:** Bar chart yang menampilkan distribusi mahasiswa per program studi.
- **Tabel:** Menampilkan daftar kelas pada semester aktif beserta status kelengkapan arsipnya.
- **Quick Actions:** Tombol akses cepat untuk: Tambah Kelas, Input Nilai, dan Upload Arsip.

### Halaman Master Data (Pola Seragam)
- **List View:** Menggunakan DataTable (TanStack Table) dengan fitur pencarian (search), penyaringan (filter), paginasi, dan aksi massal (bulk actions seperti hapus terpilih).
- **Detail/Edit View:** Ditampilkan menggunakan Sheet atau Dialog berisikan Form (React Hook Form + Zod) dengan validasi real-time.
- **Import View:** Area khusus untuk upload file CSV/Excel, menampilkan preview data dalam tabel, hasil validasi (sukses/error), dan tombol konfirmasi import.

### Halaman Manajemen Kelas
- **List View:** Ditampilkan dalam bentuk Card grid atau Tabel, dengan filter untuk Program Studi dan Tahun Ajaran.
- **Nama kelas & angkatan:** Dibentuk otomatis dari jenjang, kode program studi, dan tahun angkatan dalam format `jenjang - kode program studi - tahun angkatan` (contoh: `S2 - MIKG - 2026`). Jika kode prodi di data master sudah diawali jenjang yang sama, awalan itu tidak diulang. Perubahan program studi atau tahun angkatan memperbarui nama ini sebelum disimpan. Tampilkan nama tersebut tanpa kode `KLS-` terpisah.
- **Detail Kelas (Tab-based Navigation):**
  - **Tab Info:** Detail informasi mata kuliah, semester, dan program studi.
  - **Tab Mahasiswa:** Tabel daftar peserta kelas, tombol untuk menambah atau menghapus mahasiswa dari kelas.
  - **Tab Dosen:** Daftar dosen pengajar per peran (Penanggung Jawab Mata Kuliah/PJMK, Dosen Pengampu, Dosen Penguji).
  - **Tab Presensi:** Akses tombol untuk melakukan export Daftar Hadir Kuliah (DHK) dan Daftar Hadir Ujian (DHU).
  - **Tab Nilai:** Grid input nilai yang menyerupai spreadsheet, dilengkapi auto-calculate untuk konversi huruf mutu secara otomatis.
  - **Tab Arsip:** Area untuk melakukan upload dan melacak status arsip (RPS, Berita Acara, dll).

### Halaman Operasional
- **Generator DHK:** Sediakan filter nama Kelas dari Manajemen Kelas (angkatan sudah tercantum pada nama kelas), Mata Kuliah, Semester, dan format ekspor (PDF/Excel). Pratinjau mengikuti pilihan filter; tampilkan satu tombol **Unduh Dokumen** dan jangan tampilkan Ringkasan Berkas Ekspor.
- **Generator DHUN:** Sediakan pilihan Kelas & Angkatan dari Master Kelas (angkatan sudah tercantum pada nama kelas), Mata Kuliah, Semester, dan format ekspor (PDF/Excel). Pratinjau mengikuti pilihan; sediakan satu tombol **Unduh Dokumen** tanpa Ringkasan Berkas Ekspor.
- **Generator Formulir Nilai:** Sediakan pilihan Kelas & Angkatan dari Master Kelas (angkatan tercantum pada nama kelas), Mata Kuliah, Semester, dan format ekspor (PDF/Excel). Pratinjau mengikuti pilihan filter; sediakan satu tombol **Unduh Dokumen** untuk Formulir Nilai Terisi.
- **Nilai Input:** Sediakan filter **Kelas & Angkatan**, **Semester**, dan **Mata Kuliah**. Pilihan Kelas & Angkatan diambil dari Master Kelas; tahun angkatan sudah menjadi bagian dari nama kelas dan tidak dibuat sebagai filter terpisah. Pilihan Semester dan Mata Kuliah diambil dari master masing-masing. Perubahan filter memuat daftar nilai mahasiswa yang sesuai dan menampilkan keadaan kosong bila tidak ada hasil. Tabel tetap mendukung input nilai per mahasiswa secara inline serta konversi huruf otomatis.

### Halaman Arsip
- **Tabel Arsip Digital:** Kolom berurutan: Semester, Kelas, Mata Kuliah, DHK, DHUN, Pembaruan Terakhir, dan Aksi. Status DHK dan DHUN ditampilkan terpisah untuk setiap kelas.
- **Popup Unggah Dokumen:** Menyediakan pilihan Semester, Kelas, Mata Kuliah, dan Jenis Arsip (DHK/DHUN). Pilihan kelas mengikuti semester yang dipilih dan mata kuliah mengikuti kelas yang dipilih. Berkas scan menerima PDF/JPG/JPEG/PNG hingga 5 MB.
- **Pembaruan Arsip:** Tanggal Pembaruan Terakhir berubah setelah dokumen diunggah, diunggah ulang, atau dihapus.
- **Preview:** Fasilitas untuk melihat langsung dokumen (PDF/Image) yang telah di-upload tanpa harus mengunduhnya.

---

## 4. Responsive Behavior

- **Desktop (1280px+):** Menampilkan sidebar penuh dan area konten yang luas.
- **Tablet (768px - 1279px):** Sidebar secara default dalam keadaan terlipat (collapsed), dapat dibuka menggunakan tombol hamburger menu.
- **Mobile (< 768px):** Menggunakan bottom navigation bar atau off-canvas sidebar (Sheet). Layout elemen yang tadinya horizontal ditumpuk menjadi vertikal (stacked layouts).

---

## 5. Component Library (shadcn/ui Customization)

Daftar komponen utama shadcn/ui yang digunakan:
- **Form Controls:** Button, Input, Select, Textarea, Checkbox.
- **Overlays:** Dialog (modal luas), Sheet (sidebar kanan), Popover, Dropdown Menu.
- **Data Display:** Table, DataTable (custom wrapper dengan TanStack Table).
- **Navigation & Layout:** Tabs, Card, Badge, Avatar, Breadcrumb (custom component), Sidebar (custom component menggunakan Context).
- **Feedback:** Toast (Sonner/radix-toast), Alert, Progress.
- **Advanced:** Calendar, Date Picker, File Upload (custom component dengan dropzone), Form (terintegrasi dengan React Hook Form dan Zod).

---

## 6. Animation & Interaction

- **Page Transitions:** Transisi halaman yang halus (fade-in) menggunakan Framer Motion atau Next.js page transitions.
- **Loading States:** Penggunaan skeleton UI saat memuat data (fetching) dan spinner pada tombol saat proses submit.
- **Toast Notifications:** Muncul di sudut kanan bawah atau atas untuk setiap aksi CRUD (sukses, error, warning).
- **Form Validation Feedback:** Pesan error muncul secara inline di bawah input box dengan warna teks merah (`text-destructive`) segera saat pengguna mengetik (real-time validation).
- **Drag and Drop:** Animasi visual (perubahan border/background) saat pengguna menyeret file ke area upload (dropzone).
