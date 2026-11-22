# Checklist review NEXT-FKG

Gunakan checklist ini bersama [standar coding](../coding-standard/_index.md) untuk setiap PR. Baca berurutan dari cakupan sampai dokumentasi. Checklist menilai perubahan dan kontrak yang terdampak, bukan memaksa penyelesaian seluruh scaffold dalam satu PR. Untuk item yang tidak berlaku, catat alasannya pada hasil review; jangan menganggap kontrol terpenuhi tanpa bukti. Temuan mengutip aturan bernomor yang ditautkan. Untuk review terstruktur, gunakan skill `lead-review` dengan kedua folder ini sebagai sumber aturan.

## Pemeriksaan otomatis yang tersedia

| Pemeriksaan | Alat | Batas bukti |
| --- | --- | --- |
| Tipe strict | `bun run typecheck` | Tidak melarang semua escape hatch secara otomatis |
| Kompleksitas dan aturan anti-slop | `bun run lint` | Tidak membuktikan aturan bisnis atau ketepatan komentar SAFETY |
| Format kode | `bun run format:check` | Tidak memeriksa Markdown |
| Tes dan build | `bun run complete-check`, `bun run test:e2e` | Hanya kontrak yang benar-benar dieksekusi |
| Branch, commit, dan metadata PR | `.githooks`, `pr-hygiene`, CI | Hook lokal perlu dipasang. CI memeriksa metadata PR, branch, serta subjek commit non-merge; format template berlaku untuk PR manusia. |

Tag **(alat)** berarti pemeriksaan tersedia pada gate lokal. Tag **(hook)** berarti Git hook dapat menegakkannya. CI menjalankan typecheck, lint, format, tes, build, E2E, dan hygiene PR sesuai workflow. Reviewer memeriksa hasil perintah, lalu memusatkan review manual pada semantik dan bukti yang belum dicakup alat. Target coverage bisnis 80% belum memiliki pengukuran otomatis.

## Daftar isi

1. [Cakupan](01-scope.md)
2. [Arsitektur](02-architecture.md)
3. [Kebenaran perilaku](03-correctness.md)
4. [Keamanan SEC-01 sampai SEC-12](04-security.md)
5. [Kontrak API dan berkas](05-api-contract.md)
6. [Pengujian](06-tests.md)
7. [Commit dan dokumentasi](07-commits-and-docs.md)
