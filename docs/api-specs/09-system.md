# 09. Operasi Sistem

Kedua handler memakai origin aplikasi. Pemeriksaan lewat loopback dan aturan pemasangan rute mengikuti [Konfigurasi Lingkungan §11](../technical-specs/11-environment-configuration.md) dan [Keamanan §7](../technical-specs/07-security.md).

## 9.1 GET /health

**Tujuan** Memberi status kesiapan aplikasi dan tiap dependensi kepada operator lokal. **Akses** Loopback, tanpa cookie atau token.

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| Parameter atau body | | Tidak | Probe berjalan untuk seluruh dependensi dengan satu permintaan |

Probe paralel dengan timeout per dependensi. PostgreSQL memakai query ringan, Supabase Auth memakai pemeriksaan kesehatan layanan, dan SeaweedFS memeriksa bucket terkonfigurasi. HTTP `200` mengembalikan `status: "ok"` dan ketiga dependensi berstatus `"ok"` jika aplikasi siap. HTTP `503` mengembalikan `status: "unavailable"` jika probe gagal atau stack uji belum siap. Tambahkan `"reason": "maintenance"` selama pemeliharaan. Gunakan `Cache-Control: no-store`.

```json
{
  "status": "unavailable",
  "dependencies": {
    "postgres": "ok",
    "supabaseAuth": "ok",
    "seaweedfs": "unavailable"
  }
}
```

| Status | Nilai | Kondisi |
| --- | --- | --- |
| `503` | `status: "unavailable"` | Aplikasi belum siap atau setidaknya satu dependensi gagal atau timeout |
| `503` | `reason: "maintenance"` | Stack uji masih dalam pemeliharaan |

[Teknis §5.9.1](../technical-specs/05-module-definitions.md#591-get-health) · [AC-UMUM.03](../business/acceptance-criteria.md#kriteria-umum-lintas-fitur)

## 9.2 POST /admin/reset-state

**Tujuan** Mengembalikan stack uji lokal ke profil seed yang dipilih. **Akses** Operator loopback dengan token reset. Handler terdaftar hanya saat build `APP_ENV=test` dengan `ENABLE_RESET_API=true`.

| Lokasi | Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- | --- |
| Header | `Authorization` | string | Ya | `Bearer <token-lokal>` |
| Header | `Content-Type` | string | Ya | `application/json` |
| Header | `Origin` | URL origin | Jika dikirim | Cocok dengan origin stack uji |
| Body | `seed` | enum | Ya | `dev` atau `qa` |

Verifikasi listener, host, origin, token, dan kesesuaian identitas stack serta target DB, Auth, dan bucket. Ambil lock eksklusif reset, simpan pemeliharaan pada skema kontrol, hentikan penerimaan pekerjaan baru, dan tunggu izin aktif selesai termasuk I/O Arsip. Jalankan fase idempoten `quiescing`, `database`, `auth`, `storage`, `seeding`, dan `verification`. Jalankan migrasi dan seed resmi, siapkan akun uji, kosongkan bucket uji, dan verifikasi dependensi. Simpan progres fase di luar data yang direset. Setelah gagal parsial, pertahankan pemeliharaan dan ulang fase aktif dengan seed yang sama. Akhiri pemeliharaan setelah verifikasi lulus.

Sukses `200` dengan body langsung `{ "status": "ready", "seed": "qa" }` untuk permintaan `{ "seed": "qa" }`. `seed` pada respons sama dengan profil yang diminta.

| Kode | Status HTTP | Kondisi |
| --- | --- | --- |
| `VALIDATION_ERROR` | `400` | Body atau seed salah |
| `UNAUTHENTICATED` | `401` | Token hilang atau salah |
| `FORBIDDEN` | `403` | Pemeriksaan origin, host, loopback atau target gagal sebelum mutasi |
| `NOT_FOUND` | `404` | Handler absen pada build kerja lokal atau profil produksi |
| `RESET_CONFLICT` | `409` | Reset sedang berjalan atau profil berbeda dari reset yang harus dipulihkan |
| `DEPENDENCY_UNAVAILABLE` | `503` | Reset atau pemulihan gagal. Kirim `error.phase` dengan nama fase aman dan `error.message` dengan petunjuk mengulang seed yang sama |

Contoh body `503` setelah fase penyimpanan gagal.

```json
{
  "error": {
    "code": "DEPENDENCY_UNAVAILABLE",
    "message": "Pemulihan penyimpanan gagal. Ulangi reset dengan profil seed yang sama.",
    "phase": "storage"
  }
}
```

[Teknis §5.9.2](../technical-specs/05-module-definitions.md#592-post-adminreset-state) · [Model Data §6.8](../technical-specs/06-data-model.md#68-migrasi-dan-seed) · [AC-UMUM.03](../business/acceptance-criteria.md#kriteria-umum-lintas-fitur)
