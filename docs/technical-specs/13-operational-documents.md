# 13. Dokumen Operasional

## 13.1 Cakupan

Bagian ini menetapkan proyeksi teknis untuk DHK, DHUN, dan Formulir Nilai Terisi. Rujuk bagian ini dari spesifikasi API dan kartu implementasi. [Template cetak](../templates/PRINT_TEMPLATES_SPECIFICATION.md) menjadi acuan kop, urutan kolom, dan blok tanda tangan. AC-OP-001, AC-OP-002, AC-OP-004, dan AC-UMUM.02 menjadi acuan perilaku.

## 13.2 Keputusan

| Aspek | Keputusan | Alasan |
| --- | --- | --- |
| Konteks | Kelas dari URL detail, plus jenis ujian untuk DHUN | Menjaga identitas kelas dan semester konsisten |
| Proyeksi | Satu model server untuk pratinjau, Print, PDF, dan Excel | Menggunakan aturan isi yang sama pada semua format |
| Data sumber | Snapshot baru untuk pratinjau dan unduhan, berisi peserta aktif, nilai tersimpan, PJMK, dan pengampu | Merender data yang telah dikomit sesuai jenis dokumen |
| Print | Gunakan HTML pratinjau yang telah disegarkan, lalu buka dialog browser | Mengikuti pratinjau dan menjaga kontrol aplikasi di luar hasil cetak |
| Layout | Preset A4. DHK landscape, DHUN dan Formulir Nilai Terisi portrait | Layout tetap. Orientasi DHUN dapat ditinjau saat uji contoh cetak |
| Tanda tangan | Ruang tanda tangan fisik untuk PJMK dan pengampu sesuai jenis dokumen | Mendukung alur penandatanganan dan arsip hasil pindai |
| Ekspor | Hasil dibuat saat diminta dan dikirim sebagai unduhan privat | Mengikuti keadaan kelas yang berlaku saat ekspor |

## 13.3 Antarmuka

```ts
type DocumentRequest =
  | { classId: string; kind: "dhk" }
  | { classId: string; kind: "dhun"; examType: "uas" | "uts" }
  | { classId: string; kind: "filled-grade-form" };

type DownloadFormat = "pdf" | "xlsx";

interface OperationalDocumentService {
  getDocumentModel(actor: Administrator, request: DocumentRequest):
    Promise<OperationalDocumentModel>;

  renderDownload(actor: Administrator, request: DocumentRequest, format: DownloadFormat):
    Promise<Download>;
}
```

`OperationalDocumentModel` mencakup varian dokumen, identitas kelas/semester/mata kuliah/prodi, peserta aktif terurut menurut NIM, serta blok penandatangan. Varian DHK menyediakan data untuk 16 kolom pertemuan dan rekap presensi. DHUN menyediakan jenis ujian, berita acara, ruang tanda tangan mahasiswa, serta nilai angka/huruf. Formulir Nilai Terisi menyediakan nilai dan bidang catatan sesuai template. Nilai angka diproyeksikan sebagai desimal atau kosong, dan renderer menampilkan `—` bila huruf tersedia tanpa angka. Nilai 0 ditampilkan sebagai 0. Bidang presensi, tanggal/ruang ujian, dan catatan manual tanpa sumber data disediakan sebagai area isian kosong.

`Download` berisi tipe konten, nama berkas aman, dan berkas lengkap. Untuk label filename kelas, gunakan Nama Kelas sebagai padanan token `KodeKelas` pada template, dengan sanitasi karakter nama file. Terapkan tipe `application/pdf` atau `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`.

## 13.4 Alur dan invarian

1. Handler membentuk request dari konteks kelas setelah otorisasi. Jenis ujian mengikuti daftar UAS/UTS pada prototipe. Tolak varian atau format invalid.
2. Modul membuka transaksi baca dengan satu snapshot. Ambil identitas dan penugasan dari Kelas, serta lembar nilai dari Nilai untuk DHUN dan Formulir Nilai Terisi. Draft UI tetap pada form.
3. Untuk DHK, isi 16 kolom pertemuan, ruang tanda tangan, dan isian rekap. Untuk DHUN, tampilkan berita acara dan pengampu sebagai penguji. Untuk Formulir Nilai Terisi, pakai tab Input Nilai dan tampilkan nilai terbaru setelah simpan berhasil.
4. Jika kelas kosong, tampilkan pesan peserta kosong dan hentikan cetak serta unduh dengan `422 EMPTY_ROSTER`. Jika kelas memiliki peserta tetapi belum ada nilai tersimpan untuk Formulir Nilai Terisi, tampilkan keadaan belum ada nilai dengan `422 NO_SAVED_GRADES`. Setelah ada nilai, tampilkan seluruh peserta aktif dengan penanda kosong untuk nilai yang belum tersedia.
5. Pratinjau dirender dalam detail kelas, dengan kendali format, Print, dan Unduh Dokumen sejajar di header. DHUN juga menampilkan jenis ujian. Print menyegarkan model menjadi HTML, lalu memakai CSS print dan dialog cetak. Unduh membaca snapshot sendiri, sehingga penyimpanan yang baru dikomit tersedia pada permintaan unduh.
6. PDF dan XLSX mengikuti struktur model dengan header tabel yang terbaca dalam hasil panjang. Identitas seperti NIM menjadi teks di Excel untuk mempertahankan nol di depan. Uji tabel panjang dan halaman lanjutan dengan contoh cetak. Gunakan aturan pencetakan tetap, tanpa pilihan ukuran kertas pada UI.
7. Jika render atau transfer gagal, tampilkan pesan yang dapat ditindaklanjuti. Render lengkap harus tersedia sebelum respons sukses. Keluaran dokumen menggunakan otorisasi Administrator dan `no-store`.

## 13.5 Target dan uji contoh

| Sasaran | Target | Sumber |
| --- | --- | --- |
| Query data dokumen | Maks. 5 detik | NFR §8.1 |
| Isi DHK | 16 pertemuan | AC-OP-001.03 |
| Data terbaru | Ekspor per permintaan membaca perubahan yang sudah dikomit | AC-OP-001.04, AC-OP-002.03, AC-OP-004.02, AC-UMUM.02 |

Tempatkan proyeksi dan renderer di `src/modules/operational-documents/`. Uji isi lintas format untuk roster kosong, roster lebih panjang dari satu halaman, nilai 0, huruf langsung, nilai belum ada, nama panjang, penugasan berubah, dan PJMK belum ditetapkan. Konfirmasi ukuran cetak, orientasi DHUN, margin, dan keterbacaan melalui hasil contoh lokal. Arsip pindai dan rekap kelengkapan mengikuti [Arsip](12-archive-storage.md). Lihat [Definisi Modul](05-module-definitions.md#56-dokumen-operasional), [Keamanan](07-security.md), dan [NFR](08-non-functional-requirements.md).
