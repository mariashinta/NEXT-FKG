## 7. Dependensi dan perkakas

### 7.1 Versi dan dependensi

**Gunakan Node untuk runtime, Bun untuk paket/skrip, dan versi terkunci pada manifest serta `bun.lock`.**

Alasan: pengembangan dan build memakai resolusi dependensi yang sama.

Versi runtime mengikuti `.node-version`, `.bun-version`, dan `package.json`. Gunakan pustaka yang sudah dipilih: Zod, Drizzle, Supabase Auth, AWS SDK S3, ExcelJS, dan perangkat UI pada [stack](../technical-specs/04-tech-stack.md). Tambahkan dependensi hanya untuk kebutuhan saat ini dan sertakan perubahan lockfile. Jangan mengedit sumber vendor anti-slop tanpa mencatat asal serta memverifikasi aturan yang berubah. Upgrade mengikuti verifikasi integrasi yang terdampak.

```diff
- npm install exceljs@latest
+ bun install --frozen-lockfile
+ # Saat dependensi baru memang dibutuhkan, pin versinya dan sertakan bun.lock.
```

### 7.2 Gate dan batas enforcement

**Jalankan gate proyek sebelum handoff dan jangan melewati hook untuk menghindari kegagalan pemeriksaan.**

Alasan: perubahan dapat direview dengan bukti yang sesuai cakupannya.

Untuk perubahan kode, jalankan `bun run complete-check` dan `bun run test:e2e` sebelum commit/merge sesuai aturan kontribusi. `check:fast` hanya pemeriksaan antara. Untuk dokumentasi saja, periksa konsistensi isi, perintah, tautan, dan kebijakan yang dibaca hook; tidak perlu menambah tes perilaku aplikasi.

**(enforced)** Setelah `bun run setup:hooks`, pre-commit memeriksa format/lint berkas staged pada cakupan `scripts/check-staged.mjs`, lalu typecheck proyek. Commit-msg memeriksa pesan dan pre-push memeriksa nama branch memakai blok `pr-hygiene`. Hook tidak menjalankan seluruh tes atau build. CI PR menjalankan `check:fast`, `complete-check`, Playwright, dan validasi hygiene; push ke `dev`, `test`, atau `main` menjalankan `check:fast`. `--no-verify` dilarang untuk melewati gate.

```diff
- git commit --no-verify -m "fix: skip failing checks"
+ bun run complete-check
+ bun run test:e2e
+ git commit -m "fix(grades): reject invalid numeric input [BE-S3-01]"
```
