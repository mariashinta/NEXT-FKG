# 02. Autentikasi

Port Identitas & Akses membungkus Supabase Auth lokal. Cookie disetel pada origin aplikasi, `HttpOnly`, `SameSite=Lax`, dan `Secure` pada HTTPS. Pengecualian `Secure` berlaku untuk stack HTTP loopback. Masa sesi dan rotasi mengikuti konfigurasi stack Supabase Auth. Akun disiapkan lewat seed atau provisioning lokal. [Siklus sesi](../technical-specs/09-authentication-and-authorization.md#92-siklus-sesi) · [Model Profil](../technical-specs/06-data-model.md#62-identitas) · [Matriks akses](01-conventions.md#15-referensi-akses)

## 2.1 signIn

**Signature** `signIn(credentials): Promise<Result<Administrator>>`, dipanggil Server Action dari formulir **Masuk**. Akses tersedia untuk pengunjung pada origin aplikasi.

| Field | Tipe | Wajib | Aturan |
| --- | --- | --- | --- |
| `email` | string | Ya | Alamat surel valid |
| `password` | string | Ya | Kata sandi akun Auth |

Validasi input, verifikasi kredensial melalui port, lalu cocokkan identitas dengan profil `admin`. Terbitkan cookie sesi hanya setelah profil terverifikasi dan arahkan ke Dasbor. Contoh hasil internal `{ ok: true, data: { id: "7bdb128f-aa35-4c27-91c1-b42fb0a3a83d", fullName: "Admin Akademik", role: "admin" } }`. UI memakai sesi cookie.

| Kode | Kondisi dan respons |
| --- | --- |
| `VALIDATION_ERROR` | Format surel salah atau isian wajib kosong |
| `UNAUTHENTICATED` | Kredensial ditolak. Tampilkan “Alamat surel atau kata sandi tidak sesuai. Periksa kembali kredensial Anda.” |
| `FORBIDDEN` | Origin ditolak atau profil tidak berhak. Penolakan profil pada form memakai pesan login umum yang sama |
| `RATE_LIMITED` | Auth membatasi percobaan. Tampilkan pesan login umum |
| `DEPENDENCY_UNAVAILABLE` | Auth atau DB gagal. Tampilkan pesan layanan tidak tersedia |

[US-AUTH-001, AC-AUTH-001.01–02](../business/acceptance-criteria-breakdown/acceptance-criteria-sprint-1.md#us-auth-001-akses-administrator-administrator-akademik-fkg)

## 2.2 requireAdministrator

**Signature** `requireAdministrator(): Promise<Result<Administrator>>`. Halaman, Server Action, dan Route Handler privat memakai operasi ini sebagai pengaman. Input berasal dari cookie sesi pada request.

| Field | Tipe | Wajib | Sumber |
| --- | --- | --- | --- |
| Cookie sesi | Cookie Supabase | Ya | Request pada origin aplikasi |

Verifikasi pengguna melalui Auth lalu baca profil `admin` dengan ID yang sama. Propagasikan cookie hasil refresh bila entry point mendukung penulisan cookie. Refresh menjadi bagian dari siklus ini. Jika refresh gagal karena sesi berakhir atau tidak sah, bersihkan sesi lokal pada batas yang mendukungnya. Verifikasi profil diulang tiap operasi privat. Hasil sukses adalah `Administrator` seperti contoh §2.1, yang dipakai untuk konteks transaksi.

| Kode | Status HTTP | Kondisi |
| --- | --- | --- |
| `UNAUTHENTICATED` | `401` | Sesi hilang, tidak sah, atau berakhir. Halaman internal mengarahkan ke Masuk |
| `FORBIDDEN` | `403` | Akun sah tanpa profil Administrator |
| `DEPENDENCY_UNAVAILABLE` | `503` | Auth atau lookup profil gagal karena gangguan dependensi |

[AC-AUTH-001.03](../business/acceptance-criteria-breakdown/acceptance-criteria-sprint-1.md#ac-auth-00103-melindungi-halaman-internal) · [AC-UMUM.01](../business/acceptance-criteria.md#kriteria-umum-lintas-fitur)

## 2.3 signOut

**Signature** `signOut(): Promise<Result<null>>`, dipanggil Server Action saat Administrator memilih **Keluar**.

| Field | Tipe | Wajib | Sumber |
| --- | --- | --- | --- |
| Cookie sesi | Cookie Supabase | Ya | Request pada origin aplikasi |

Verifikasi akses Administrator. Akhiri sesi aktif melalui Supabase Auth, hapus cookie lokal, lalu arahkan ke Masuk. Contoh hasil sukses internal `{ ok: true, data: null }`. Jika sesi sudah berakhir, bersihkan cookie yang tersisa dan arahkan ke Masuk. Bila Auth gagal mengakhiri sesi aktif, bersihkan cookie lokal dan tampilkan kegagalan tanpa mengonfirmasi pengakhiran sesi di Auth.

| Kode | Kondisi |
| --- | --- |
| `FORBIDDEN` | Origin ditolak atau akun sah tanpa profil Administrator |
| `DEPENDENCY_UNAVAILABLE` | Auth tidak dapat menyelesaikan pengakhiran sesi |

[AC-AUTH-001.04](../business/acceptance-criteria-breakdown/acceptance-criteria-sprint-1.md#ac-auth-00104-mengakhiri-sesi-administrator) · [Siklus sesi](../technical-specs/09-authentication-and-authorization.md#92-siklus-sesi)
