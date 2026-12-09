# 12. Arsip dan Penyimpanan

## 12.1 Cakupan

Bagian ini mendefinisikan kontrak unggah, riwayat, pratinjau, hapus, dan pemulihan DHK/DHUN. Rujuk bagian ini dari kontrak API, model data, dan kartu implementasi. Unit riwayat adalah satu berkas berhasil untuk satu jenis dalam satu kelas. AC-AR-001–005 dan AC-UMUM.03 menjadi acuan.

## 12.2 Keputusan

| Aspek | Keputusan | Alasan |
| --- | --- | --- |
| Transfer | Next.js menerima multipart dan memanggil adapter S3 server-side | Satu permintaan unggah dari browser dan aturan validasi terpusat |
| Akses | Bucket privat dan pratinjau melalui handler berotorisasi | Menjaga akses arsip dalam sesi Administrator |
| Versi | Key unik per operasi unggah dan satu entri per unggahan yang berhasil | Setiap versi dapat dilihat atau dihapus tersendiri |
| Konsistensi | Jurnal operasi PostgreSQL sebelum I/O objek. Publikasi riwayat setelah konfirmasi penyimpanan | Pemulihan dapat melanjutkan hasil setelah interupsi |
| Percobaan ulang | `requestId` client-generated pada unggah dan hapus, dengan hasil terminal yang dapat dipanggil ulang | Menghindari duplikasi ketika browser kehilangan respons |
| Status bisnis | Diturunkan dari keberadaan entri per jenis. Rincian progres hanya ditampilkan pada operasi terkait | Ringkasan selalu memakai **Menunggu** dan **Sudah Unggah** |
| Penghapusan | Hapus objek, konfirmasi, lalu hapus metadata dan perbarui ringkasan dalam transaksi | Status sesuai entri dan berkas yang berhasil dihapus |
| Rekap | Gunakan status dari satu snapshot, dua jenis per kelas, dan filter semester/prodi yang sama untuk tampilan dan ekspor | Angka kelengkapan konsisten |

## 12.3 Antarmuka server

```ts
type ArchiveKind = "dhk" | "dhun";
type ArchiveScope = { semesterId?: string; programId?: string };
type ArchiveWorkspaceSummary = {
  rows: ArchiveSummaryRow[];
  completeness: ArchiveCompleteness;
};

type ArchiveMutation =
  | { status: "completed"; archiveId: string }
  | { status: "pending"; requestId: string }
  | { status: "failed"; code: string; message: string };

interface ArchiveService {
  upload(actor: Administrator, input: {
    classId: string; kind: ArchiveKind; requestId: string; file: File;
  }): Promise<ArchiveMutation>;

  remove(actor: Administrator, input: {
    classId: string; archiveId: string; requestId: string;
  }): Promise<ArchiveMutation>;

  getOperation(actor: Administrator, classId: string, requestId: string):
    Promise<ArchiveMutation>;

  listHistory(actor: Administrator, classId: string): Promise<ArchiveEntry[]>;
  openPreview(actor: Administrator, classId: string, archiveId: string):
    Promise<PrivateFile>;

  listArchiveSummary(actor: Administrator, scope: ArchiveScope):
    Promise<ArchiveSummaryRow[]>;
  getCompleteness(actor: Administrator, scope: ArchiveScope):
    Promise<ArchiveCompleteness>;
  getWorkspaceSummary(actor: Administrator, scope: ArchiveScope):
    Promise<Result<ArchiveWorkspaceSummary>>;
  exportArchiveSummary(actor: Administrator, scope: ArchiveScope):
    Promise<Download>;
}

interface ArchiveObjectStore {
  put(key: string, file: File, contentSha256: string): Promise<void>;
  head(key: string): Promise<ObjectMetadata | null>;
  open(key: string): Promise<ReadableStream<Uint8Array>>;
  delete(key: string): Promise<void>;
  checkBucket(): Promise<void>;
}
```

`null` dari `head` berarti objek dipastikan tidak ditemukan. Timeout, izin gagal, dan bucket tidak tersedia adalah error terpisah. Adapter `delete` menerima objek yang memang sudah tidak ada sebagai hasil idempoten bila storage mengonfirmasi ketiadaannya. `PrivateFile` membawa stream, panjang, MIME tervalidasi, dan nama berkas. Port memakai adapter S3 di stack lokal dan adapter uji yang dapat menahan atau memutus respons simulasi. Handler hanya menerima UUID dan entri yang berada pada kelas yang diminta.

## 12.4 Status operasi dan penghapusan

### 12.4.1 Alur unggah

1. Periksa akses, kelas, jenis, batas 5.242.880 byte, ekstensi dan signature isi PDF, JPEG atau PNG, serta MIME yang cocok. Tolak berkas kosong atau format salah dengan pesan yang menyebut batas.
2. Buat jurnal `pending` dengan ID operasi, identitas kelas/pelaku, fingerprint, nama, ukuran, jenis, dan key objek yang dibuat server. Pemakaian ulang ID dengan target atau fingerprint berbeda memberi `409 REQUEST_ID_CONFLICT`.
3. Simpan objek melalui port. Setelah sukses atau setelah hasil ambigu berhasil diverifikasi terhadap ukuran dan checksum dalam jurnal, komit entri, waktu pembaruan, dan hasil `succeeded` dalam satu transaksi. Konfirmasi hasil kepada browser setelah commit.
4. Jika unggah gagal secara pasti, tandai operasi `failed`. Jika hasil belum bisa ditentukan, pertahankan `pending` dan lanjutkan pemeriksaan. Ketika objek belum tersedia dan operasi masih dapat diulang, browser dapat mengirim ulang file yang sama dengan ID yang sama. Bila proses pemulihan memutuskan percobaan sudah berakhir, lakukan pembersihan key milik unggahan gagal secara idempoten.
5. Unggah pertama yang gagal mempertahankan **Menunggu**. Unggah ulang yang gagal mempertahankan semua entri terdahulu dan **Sudah Unggah**. Pembaruan Terakhir berubah hanya saat publikasi sukses.

### 12.4.2 Alur hapus dan pratinjau

1. UI meminta konfirmasi penghapusan entri. Server menyimpan jurnal dengan key entri. Maksimal satu hapus aktif per entri. Percobaan lain dapat memeriksa operasi aktif atau menerima konflik.
2. Server menghapus objek melalui port. Setelah hasil sukses atau ketiadaan objek terkonfirmasi, server menghapus entri serta memperbarui ringkasan dan hasil operasi dalam satu transaksi. Entitas lain pada kelas tetap tersedia.
3. Jika hasil ambigu, pertahankan entri, status ringkasan, dan waktu pembaruan. UI menandai penghapusan sedang diperiksa. Pratinjau entri tersebut dapat memberi `409 ARCHIVE_DELETE_PENDING`. Kegagalan definitif saat objek tetap ada mempertahankan entri dan memulihkan akses pratinjau.
4. Pratinjau biasa memeriksa kelas dan entri serta menyajikan berkas privat dari origin aplikasi sebagai PDF atau gambar. Gangguan storage memberi pesan coba lagi. Riwayat diurutkan `created_at DESC, id DESC`.

### 12.4.3 Mesin status dan rekonsiliasi

| Dari | Ke | Pelaku | Syarat | Efek |
| --- | --- | --- | --- | --- |
| Baru | `pending` | Server | Input sah dan ID unik, sasaran masih memenuhi syarat | Simpan jurnal sebelum I/O |
| `pending` | `pending` | Server/pemulih | Timeout atau pemeriksaan belum konklusif | Simpan jadwal coba lagi dan kode aman |
| `pending` | `succeeded` | Server/pemulih | Objek unggah terverifikasi atau objek sasaran hapus terkonfirmasi hilang | Komit hasil dan pembaruan riwayat |
| `pending` | `failed` | Server/pemulih | Hasil gagal definitif | Pertahankan status bisnis dan catat instruksi pemulihan |

`succeeded` dan `failed` terminal untuk ID tersebut. Percobaan ulang menyajikan hasil terminal yang sama. Transisi lain ditolak sebagai `422 INVALID_TRANSITION`. Modul menyerialisasi pekerjaan per ID operasi sehingga request sinkron dan rekonsiliasi tidak memublikasikan dua hasil. Gunakan lock per operasi yang dilepas saat koneksi berakhir, dan cek ulang status sebelum efek lanjutan. Dari jurnal, pemulih melanjutkan operasi setelah restart, memakai backoff dan membedakan sementara dari definitif. Pemulih hanya menghapus objek yatim dari key yang terdaftar, terminal gagal, dan bebas referensi entri. Pembersihan dapat mengulang pemeriksaan untuk PUT terlambat setelah timeout. Pengujian mensimulasikan PUT atau DELETE sukses di storage sebelum commit DB gagal.

## 12.5 Ringkasan, kinerja, dan akses

Status per jenis adalah **Sudah Unggah** jika minimal satu entri masih tersimpan. Jika riwayat jenis itu kosong, statusnya **Menunggu**. Kelengkapan dihitung dari jumlah jenis yang sudah diunggah, `0/2`, `1/2`, atau `2/2`. Baris Arsip global berisi Semester, Kelas, Mata Kuliah, Program Studi, status DHK dan DHUN, Kelengkapan, Pembaruan Terakhir, serta tautan **Lihat riwayat**. Gunakan penanda kosong untuk tanggal ketika belum ada perubahan. Mutasi dan pratinjau berkas berada di detail kelas. Halaman Workspace `/arsip/verifikasi` memanggil `getWorkspaceSummary(actor, scope)` agar daftar baris (`rows`) dan kartu agregat (`completeness`) selalu berasal dari satu snapshot transaksi baca-saja (`REPEATABLE READ`) yang sama.

Ekspor rekap mengikuti CSV UTF-8 pada prototipe, dengan kolom semester, program studi, kelas, status DHK, status DHUN, dan persentase `0%`, `50%`, atau `100%`. Ekspor tanpa hasil tetap memuat header. Terapkan kontrol spreadsheet [SEC-12](07-security.md#71-peta-ancaman-dan-kontrol). [Prototipe Arsip](../../dist/screens/arsip.html)

| Pengukuran | Target atau batas | Sumber |
| --- | --- | --- |
| Ukuran berkas masuk | 5.242.880 byte | NFR §8.1 |
| Query ringkasan dan ekspor | Maks. 5 detik untuk query ekspor/laporan | NFR §8.1 |
| Permintaan daftar standar | Maks. 2 detik pada kondisi normal | NFR §8.1 |

Gunakan `no-store`, MIME hasil validasi, `X-Content-Type-Options: nosniff`, dan nama aman pada pratinjau. Tempatkan service dan port di `src/modules/archive/` serta adapter S3 sebagai internal modul. Rekonsiliasi memakai role terbatas dan ikut mekanisme jeda reset. Dokumen cetak aktif mengikuti [Dokumen Operasional](13-operational-documents.md). Lihat [Model Data](06-data-model.md#66-arsip), [Keamanan](07-security.md), dan [NFR](08-non-functional-requirements.md).

### 12.5.1 Validasi saat scaffold

Stack uji lokal memverifikasi SeaweedFS 4.54 dengan bucket privat, izin runtime terbatas ke bucket, operasi PUT/GET/penghapusan, checksum, dan pembedaan HTTP 404 objek hilang dari gangguan koneksi. Provisioning membuat bucket hanya saat pemeriksaan S3 mengonfirmasi 404, lalu memeriksa tulis/baca/hapus objek probe menggunakan kredensial runtime. Bukti ini mencakup perilaku layanan dasar; adapter aplikasi Arsip, timeout/backoff operasional, jurnal/pemulihan, dan backup belum diuji. Evaluasi provisioning serta backup bersama DB sebelum stack menampung data operasional.
