# 08. Persyaratan Nonfungsional

## 8.1 Performa dan kapasitas

| Sasaran | Target | Cakupan dan verifikasi | Sumber |
| --- | --- | --- | --- |
| Transaksi standar | Maks. 2 detik | Ukur waktu aksi hingga respons server untuk daftar, rincian, dan CRUD pada kondisi normal | PRD §4, AC-UMUM.04 |
| Query ekspor atau laporan | Maks. 5 detik | Ukur query snapshot dokumen dan rekap. Catat durasi render dan transfer secara terpisah agar sumber latensi dapat dibedakan | PRD §4, AC-UMUM.04 |
| Kapasitas akses | Setidaknya 200 pengguna konkuren | Target kapasitas PRD. Profilkan beban sintetis dan catat ukuran dataset, jenis operasi, spesifikasi mesin, serta error | PRD §4 |
| Berkas Arsip | Maks. 5 MB per berkas, 5.242.880 byte | Uji berkas valid pada batas dan tolak yang melampaui batas | AC-AR-001.01–02, AC-AR-002.01–02, batas byte SQL awal |
| Berkas impor | Maks. 5 MB per berkas, 5.242.880 byte | Uji penolakan ukuran dan struktur sebelum transaksi | Templat Impor |
| DHK | 16 pertemuan | Uji isi tabel dan area paraf pada pratinjau, Print, PDF, dan Excel | AC-OP-001.03 |

Lingkungan uji mendokumentasikan versi runtime dan konfigurasi pool. Laporkan p50, p95, maksimum dan error rate bersama target sehingga waktu respons yang melampaui batas tetap terlihat. Validasi kapasitas 200 pengguna memerlukan lingkungan dan profil beban yang representatif. Angka dalam tabel adalah target, dengan hasil pengukuran dicatat pada implementasi. [PRD §4](../requirements/PRD.md#4-non-functional-requirements) · [Templat impor](../templates/IMPORT_TEMPLATES_SPECIFICATION.md)

## 8.2 Konsistensi dan pemulihan

- Setelah mutasi dikomit, pembacaan berikutnya menyajikan data tersimpan terbaru. Pratinjau dan ekspor per permintaan membaca satu snapshot. Rujukan AC-UMUM.02.
- Kesalahan operasi menyampaikan tindakan pemulihan dan menjaga data sebelumnya. Arsip yang hasilnya belum diketahui memakai keadaan operasi terpisah. Pemulihan menuntaskan hasil sesuai kontrak. Rujukan AC-UMUM.03 dan AC-AR-001.03.
- Health menandai dependensi yang gagal. Dasbor menawarkan aksi coba lagi. Reset mengembalikan stack uji ke seed yang dipilih. Rujukan AC-DASH-001.03 dan keputusan operasi lokal.
- PRD menetapkan pencadangan DB harian. Untuk fase lokal, kemampuan pemulihan stack uji bertumpu pada migrasi dan seed. Pemenuhan backup untuk data nyata, jadwal, retensi, dan uji pemulihan DB beserta objek Arsip perlu divalidasi sebelum penggunaan operasional. [PRD §4](../requirements/PRD.md#4-non-functional-requirements)

## 8.3 Aksesibilitas dan penggunaan

UI mendukung desktop dan tablet, label input yang jelas, interaksi keyboard, fokus pada modal, serta pesan validasi per bidang. Tabel besar memakai scroll horizontal dan kontrol ekspor menyusun ulang pada viewport sempit. Keadaan kosong, pemuatan, gagal, dan sukses dapat dibedakan. Rujukan PRD §4, AC-DASH-001.02–03, dan template dokumen.

## 8.4 Bukti verifikasi

Uji unit pada ambang nilai, validasi format, dan status. Uji integrasi pada FK/RLS, race roster dengan simpan nilai, rollback batch, duplikasi impor, pemulihan S3, dan isolasi reset. Uji browser pada login, pendaftaran peserta, simpan nilai, ekspor, dan riwayat Arsip. Catat uji performa terpisah dari build dan tes fungsi.
