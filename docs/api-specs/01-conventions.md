# 01. Konvensi Antarmuka

## 1.1 Transport dan batas kontrak

| Entry point | Kontrak |
| --- | --- |
| Server Components | Panggilan fungsi TypeScript untuk baca, melalui port modul pemilik |
| Server Actions | Panggilan dari form atau UI untuk mutasi, dengan sesi cookie dan pemeriksaan origin |
| Route Handlers | HTTP pada `APP_ORIGIN` untuk multipart, pratinjau atau unduhan berkas, dan operasi sistem |
| Integrasi internal | PostgreSQL via Drizzle, Supabase Auth via port Identitas & Akses, dan S3 SeaweedFS via port Arsip |

Awalan `/api` dipakai untuk handler berkas internal. Rute sistem tetap di `/health` dan `/admin/reset-state`. Versi pada indeks adalah versi spesifikasi. Rute berkas dan bentuk DTO yang dirinci di sini merupakan keputusan rancangan untuk aplikasi Next.js. Skema `academic` tetap privat. [Arsitektur §2.2](../technical-specs/02-system-architecture.md#22-alur-permintaan) · [Stack §4](../technical-specs/04-tech-stack.md) · [Keamanan §7.2](../technical-specs/07-security.md#72-akses-basis-data)

## 1.2 Input, hasil, dan sesi

- Validasi input dengan Zod di batas server. `UUID` dan `DateTime` di contoh adalah string UUID dan ISO 8601 dengan offset waktu. String domain dibersihkan dan nilai wajib yang kosong ditolak. Kolom opsional boleh dihilangkan. `null` eksplisit berlaku hanya pada kolom yang mengizinkannya.
- Fungsi TypeScript memakai argumen dan DTO bertipe. Di kontrak fungsi, `Result<T>` adalah hasil sukses atau gagal. Server Action meneruskan hasil terstruktur yang dapat diserialisasi atau mengarahkan navigasi sesuai operasi. Respons JSON HTTP menghilangkan diskriminator `ok` dan mengirim `{ "data": ... }` atau `{ "error": ... }`. [Operasi Sistem](09-system.md) memakai body khusus.
- Pemanggil server dapat meneruskan konteks transaksi dari modul yang membuka snapshot atau transaksi tulis. Konteks tersebut hanya tersedia antarmodul. Signature menampilkan input bisnis dan mencantumkan transaksi secara eksplisit saat operasi mengharuskan transaksi yang sudah dibuka.
- `issue.field` menunjuk kolom atau jalur input. `issue.row` adalah nomor baris sumber berkas, dimulai dari 1 dengan header pada baris 1. Untuk edit nilai, jalur seperti `edits.0.numericGrade` menunjuk elemen array pertama.
- HTTP JSON memakai `application/json`. Impor dan unggah menerima `multipart/form-data`. Pratinjau berkas memakai `Content-Disposition: inline`. Unduhan memakai `Content-Disposition: attachment` dengan nama aman. MIME PDF adalah `application/pdf`, XLSX adalah `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, dan CSV adalah `text/csv; charset=utf-8`.
- Gunakan cookie sesi pada origin aplikasi. Server menurunkan `actor` dari sesi dan profil. Mutasi berbasis cookie memeriksa origin. Terapkan `Cache-Control: no-store` untuk respons privat dan `X-Content-Type-Options: nosniff` pada berkas. Setelah commit, segarkan tampilan yang terdampak. Saat gagal, pertahankan draft dan tunjukkan tindakan pemulihan yang berlaku. [Keamanan §7.3](../technical-specs/07-security.md#73-http-berkas-dan-kredensial) · [AC-UMUM.01–04](../business/acceptance-criteria.md#kriteria-umum-lintas-fitur)

```ts
type Issue = { field?: string; row?: number; message: string };
type ApiError = { code: string; message: string; issues?: Issue[] };
type Result<T> = { ok: true; data: T } | { ok: false; error: ApiError };
type Download = { contentType: string; fileName: string; bytes: Uint8Array };
```

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Periksa kembali data yang diisi.",
    "issues": [{ "field": "code", "message": "Kode wajib diisi." }]
  }
}
```

## 1.3 Paginasi dan urutan

Operasi yang mengembalikan `Page<T>` menerima parameter berikut melalui filter bertipe. Filter URL UI dipetakan ke kontrak yang sama. Nilai di luar batas ditolak sebagai `VALIDATION_ERROR`.

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `page` | integer | Tidak | Mulai dari 1, default 1 |
| `limit` | integer | Tidak | 1–100, default 25 |

`Page<T>` berbentuk `{ items: T[]; page: number; limit: number; total: number }`. Hitung `total` setelah filter dan sebelum paginasi dalam snapshot yang sama. Halaman di luar hasil mengembalikan `items: []` dan total yang benar. Tiap operasi menetapkan urutan tetap dengan UUID terakhir sebagai pemecah seri. Roster, riwayat Arsip, dan ekspor membaca seluruh cakupan yang ditetapkan oleh operasinya. [Definisi Modul §5.1–5.4](../technical-specs/05-module-definitions.md)

## 1.4 Status HTTP dan kode bersama

Status di bawah berlaku pada batas HTTP. Fungsi dan Server Actions memakai kode domain. Operasi dapat menambah kode khusus sesuai kondisi.

| Status | Kode | Kondisi |
| --- | --- | --- |
| `200` | | Baca, impor yang diproses, hasil health siap, reset selesai, atau berkas tersedia |
| `201` | | Unggahan arsip baru atau hasil sukses yang diputar ulang dari jurnal |
| `202` | | Operasi unggah arsip masih `pending` |
| `400` | `VALIDATION_ERROR` | Field, UUID, filter, jenis, atau struktur input salah |
| `401` | `UNAUTHENTICATED` | Sesi tidak sah atau berakhir, atau token reset salah |
| `403` | `FORBIDDEN` | Profil Administrator tidak sesuai, origin ditolak, atau akses target ditolak |
| `404` | `NOT_FOUND` | Entitas tidak ditemukan pada cakupan operasi atau rute tidak terdaftar |
| `409` | `CONFLICT` | Duplikasi atau perubahan bersamaan melanggar invarian operasi |
| `413` | `FILE_TOO_LARGE` | Berkas atau request melampaui batas |
| `415` | `UNSUPPORTED_FILE_TYPE` | Format unggah atau impor tidak termasuk daftar yang didukung |
| `422` | `INVALID_TRANSITION` | Transisi status ditolak. Kode khusus untuk prasyarat bisnis tercantum per operasi |
| `500` | `INTERNAL_ERROR` | Pemrosesan gagal dengan penyebab internal. Respons berisi pesan aman untuk dicoba kembali |
| `503` | `DEPENDENCY_UNAVAILABLE` | Dependensi gagal atau pekerjaan baru dijeda saat pemeliharaan |

Setiap operasi privat dapat mengembalikan `UNAUTHENTICATED`, `FORBIDDEN`, `DEPENDENCY_UNAVAILABLE`, dan `INTERNAL_ERROR`. Operasi dengan input tervalidasi juga dapat mengembalikan `VALIDATION_ERROR`. Tabel di tiap modul menambahkan kegagalan yang perlu ditangani oleh pemanggil. Kode dan pesan respons tidak membawa rincian SQL, Auth, koneksi, kredensial, atau key objek. [Konvensi modul](../technical-specs/05-module-definitions.md#51-konvensi-antarmuka) · [Kontrol keamanan](../technical-specs/07-security.md#71-peta-ancaman-dan-kontrol)

## 1.5 Referensi akses

| Identitas | Izin |
| --- | --- |
| Administrator Akademik FKG (`admin`) | Masuk, Keluar, Data Master, Kelas, Nilai, Dokumen Operasional, Arsip dan Dasbor |
| Pengunjung atau sesi yang tidak memenuhi syarat | Masuk. Halaman internal meminta login saat tidak ada sesi |
| Pemanggil loopback | `GET /health` |
| Operator stack uji | `POST /admin/reset-state` dengan token dan build uji yang sesuai. Untuk data akademik, masuk sebagai Administrator |

[Autentikasi dan Otorisasi §9.3](../technical-specs/09-authentication-and-authorization.md#93-matriks-akses)
