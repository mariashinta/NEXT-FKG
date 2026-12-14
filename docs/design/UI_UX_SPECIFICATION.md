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
- **Workspace:** Dashboard, Manajemen Kelas, dan Arsip.
- **Data Master:** Program Studi, Tahun Ajaran, Mata Kuliah, Mahasiswa, dan Dosen.
- **Pengaturan:** Pengaturan sistem, ditempatkan paling akhir sebelum area profil.

Halaman **Arsip** menampilkan ringkasan kelengkapan dan satu tabel status DHK/DHUN dengan tautan riwayat per kelas. Filter semester, program studi, dan status serta pencarian kelas atau mata kuliah menentukan cakupan ringkasan, tabel, dan ekspor. Unggah dan pengelolaan berkas dilakukan dari tab Arsip pada detail kelas.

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
- **Kontrol Ringkasan:** Informasi waktu pembaruan dan tombol **Muat ulang ringkasan** berada di area header dashboard.
- **Akses Cepat Kelas:** Sediakan pintasan DHK, DHUN, Input Nilai, dan Riwayat Arsip Kelas. Dialog pemilih kelas memiliki filter Semester, Program Studi, dan Mata Kuliah. Semester aktif dipilih saat pertama dibuka. Pilihan program studi dan mata kuliah mengikuti filter sebelumnya. Admin juga bisa mencari nama kelas atau tahun angkatan langsung di dropdown **Kelas dan angkatan**. Buka tab yang dipilih pada rincian kelas, dengan konteks kelas yang tetap terbawa saat berpindah tab.

### Halaman Master Data (Pola Seragam)
- **List View:** Menggunakan DataTable (TanStack Table) dengan fitur pencarian (search), penyaringan (filter), paginasi, dan aksi massal (bulk actions seperti hapus terpilih).
- **Detail/Edit View:** Ditampilkan menggunakan Sheet atau Dialog berisikan Form (React Hook Form + Zod) dengan validasi real-time.
- **Import View:** Area khusus untuk upload file CSV/Excel, menampilkan preview data dalam tabel, hasil validasi (sukses/error), dan tombol konfirmasi import.

### Halaman Manajemen Kelas
- **List View:** Ditampilkan dalam bentuk Card grid atau Tabel, dengan filter untuk Program Studi dan Tahun Ajaran.
- **Form Tambah Kelas:** Mata Kuliah, Program Studi, Tahun Angkatan, dan Semester wajib dipilih. Tahun Angkatan menggunakan dropdown dengan pilihan 2010–2040 dan placeholder **Pilih tahun angkatan**. Setelah prodi dan tahun dipilih, pratinjau nama kelas yang hanya-baca diperbarui otomatis.
- **Nama kelas & angkatan:** Dibentuk otomatis dari jenjang, kode program studi, dan tahun angkatan dalam format `jenjang - kode program studi - tahun angkatan` (contoh: `S2 - MIKG - 2026`). Jika kode prodi di data master sudah diawali jenjang yang sama, awalan itu tidak diulang. Perubahan program studi atau tahun angkatan memperbarui nama ini sebelum disimpan. Tampilkan nama tersebut tanpa kode `KLS-` terpisah.
- **Detail Kelas (Tab-based Navigation):**
  - **Tab Info:** Detail informasi mata kuliah, semester, dan program studi.
  - **Tab Mahasiswa:** Tabel daftar peserta kelas, tombol untuk menambah atau menghapus mahasiswa dari kelas.
  - **Tab Dosen:** Daftar dosen pengajar per peran (Penanggung Jawab Mata Kuliah/PJMK dan Dosen Pengampu yang juga bertindak sebagai penguji).
  - **Tab Daftar Hadir Kuliah (DHK):** Generator dan pratinjau ekspor DHK 16 pertemuan.
  - **Tab Daftar Hadir Ujian dan Nilai (DHUN):** Generator dan pratinjau dokumen ujian yang memuat nilai akhir.
  - **Tab Input Nilai:** Tampilkan grid nilai sesuai kelas yang sedang dibuka tanpa filter kelas, mata kuliah, atau semester. Sediakan pemilih metode input angka atau huruf; angka dikonversi otomatis, sedangkan huruf dipilih langsung tanpa konversi balik. Pratinjau Formulir Nilai Terisi langsung tampil.
  - **Tab Arsip Digital:** Tampilkan riwayat dokumen DHK/DHUN yang sudah diunggah untuk kelas tersebut saja. Setiap unggahan menjadi baris riwayat baru, dapat difilter per jenis dokumen, dipratinjau, dan dihapus per berkas. Tombol **Unggah dokumen** menambahkan record baru tanpa mengganti riwayat lama.

### Tab Operasional pada Rincian Kelas
- **Generator DHK:** Gunakan kelas, mata kuliah, dan semester yang terikat pada rincian kelas tanpa kontrol filter. Tampilkan pratinjau langsung di kartu **Dokumen kelas**; sejajarkan pilihan format PDF/Excel serta tombol **Print** dan **Unduh Dokumen** di header pratinjau.
- **Generator DHUN:** Gunakan kelas, mata kuliah, dan semester yang terikat pada rincian kelas tanpa kontrol filter. Letakkan pilihan jenis ujian, format PDF/Excel, tombol **Print**, dan **Unduh Dokumen** pada header kartu pratinjau; pratinjau langsung mengikuti konteks kelas.
- **Input Nilai dan Formulir Nilai:** Tampilkan nilai untuk kelas, mata kuliah, dan semester yang sedang dibuka tanpa filter data. Tampilkan konteks kelas sebagai informasi tetap. Sediakan pemilih **Jenis input nilai** dengan opsi **Nilai angka** dan **Nilai huruf**. Tabel mendukung input inline sesuai metode: nilai angka 0–100 dikonversi otomatis ke huruf; huruf A/B+/B/C+/C/D/E dipilih langsung dan tidak menghasilkan angka. Metode yang dipilih berlaku pada baris yang diedit saja, sehingga nilai lain yang tersimpan tetap dipertahankan. Sediakan satu tombol **Simpan nilai** di bawah tabel input, sejajar di kanan dengan ringkasan jumlah mahasiswa dan validasi nilai. Pratinjau formulir selalu tampil; letakkan pilihan format PDF/Excel serta tombol **Print** dan **Unduh Dokumen** di atas pratinjau. Gunakan nilai terbaru yang tersimpan; tampilkan — untuk nilai angka yang tidak tersedia karena input dilakukan langsung sebagai huruf. Jangan sediakan menu atau halaman formulir terpisah.

### Status nilai mahasiswa

- Tambahkan dropdown **Status nilai** pada setiap baris mahasiswa di tab **Input Nilai**, sebelum kolom **Status penyimpanan**. Pilihannya **Belum Input**, **Sementara**, dan **Final**. Gunakan **Belum Input** sebagai pilihan awal.
- Simpan status per mahasiswa dalam kelas. Admin dapat memilih ketiga status secara manual. Status Final tetap mengizinkan edit nilai, dan perubahan status tidak mengubah nilai angka atau huruf.

### Kehadiran dosen pada tab Dosen

- Di bawah penugasan PJMK dan pengampu, tampilkan kartu **Daftar Hadir Dosen Mengajar**, lalu kartu **Jumlah kehadiran dosen**. Gunakan [Penugasan Dosen](../../dist/screens/penugasan-dosen.html) sebagai acuan tata letak.
- Letakkan tombol **Unggah scan** di samping input berkas, termasuk pada layar ponsel. Tampilkan format PDF, JPG, JPEG, atau PNG dan batas 5 MB di bawah input. Riwayat kelas menampilkan nama berkas, waktu unggah, serta aksi **Pratinjau** dan **Cetak** di setiap baris. Pratinjau membuka dialog dan Cetak membuka scan terpilih untuk dicetak melalui browser.
- Pada tabel **Jumlah kehadiran dosen**, tampilkan nama, NIP, peran, dan input **Jumlah hadir**. Tampilkan satu baris untuk dosen yang memiliki dua peran. **Simpan jumlah hadir** menyimpan rekap per dosen per kelas meskipun scan belum tersedia. Kolom kosong berarti belum dicatat. Nilai 0 dan bilangan bulat di atas 16 diterima.

### Tab Arsip Digital pada Rincian Kelas
- **Riwayat per kelas:** Tabel hanya memuat berkas yang diunggah pada kelas aktif, dengan jenis dokumen, nama berkas, tanggal unggah, ukuran, status, dan aksi.
- **Unggah dokumen:** Tombol tetap tersedia. Jenis dokumen DHK/DHUN dipilih pada kelas aktif; setiap berkas PDF/JPG/JPEG/PNG hingga 5 MB ditambahkan sebagai record baru.
- **Riwayat unggah:** Beberapa berkas DHK dan beberapa berkas DHUN dapat tersimpan pada satu kelas. Riwayat terbaru ditampilkan lebih dulu; unggah baru tidak menghapus berkas terdahulu.
- **Menu Arsip global:** Menampilkan status terbaru DHK dan DHUN, kelengkapan lintas kelas, dan tautan menuju riwayat tiap kelas.
- **Pratinjau dan hapus:** Pratinjau menampilkan detail berkas yang dipilih. Hapus berlaku pada satu record, bukan seluruh riwayat jenis dokumen.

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
