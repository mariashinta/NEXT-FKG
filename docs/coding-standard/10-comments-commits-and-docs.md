## 10. Komentar, commit, dan dokumentasi

### 10.1 Acuan dan cakupan perubahan

**Batasi PR pada kartu atau issue yang dinyatakan dan perbarui dokumentasi aktif ketika perilaku, kontrak, atau cara operasi berubah.**

Alasan: reviewer dapat menilai hasil tanpa menebak cakupan dan sumber persyaratannya.

Dokumen bisnis menentukan perilaku, spesifikasi teknis/API menentukan rancangan, dan kode serta pengujian membuktikan implementasi. Arsip bukan acuan untuk mengganti AC aktif. Standar pada folder ini merinci aturan coding; [CLAUDE.md](../../CLAUDE.md) dan [AGENTS.md](../../AGENTS.md) memuat alur kerja agen. Baca panduan relevan dalam `node_modules/next/dist/docs/` sebelum menulis kode Next.js. Jangan memakai contoh API lama ketika panduan versi terpasang berbeda.

Aturan berlaku untuk kode baru atau yang diubah. Gap scaffold diselesaikan oleh kartu pemilik, bukan refactor massal tanpa cakupan. Dokumentasi ini tidak menyatakan integrasi target sudah bekerja. Status operasi API menjadi `OK` hanya setelah implementasi dan verifikasinya selesai. Dokumentasi memakai bahasa Indonesia; identifier, kode, pesan commit, dan teks PR memakai bahasa Inggris. Literal domain serta pesan UI tetap mengikuti dokumen bisnis dalam bahasa Indonesia.

```diff
- // cookies() diperlakukan sinkron berdasarkan contoh lama.
- const cookieStore = cookies();
+ // Mengikuti panduan cookies pada Next.js terpasang.
+ const cookieStore = await cookies();
```

### 10.2 Komentar dan penundaan

**Tulis komentar untuk alasan atau invariant, dan catat pekerjaan tertunda pada kartu/issue yang dapat ditelusuri.**

Alasan: komentar tidak menggantikan kode selesai dan pekerjaan sisa memiliki pemilik.

Hapus kode mati dan kode yang dikomentari. Jangan tinggalkan `TODO`/`FIXME` pada diff pekerjaan yang dinyatakan selesai. Pengecualian penundaan memakai `DEFERRED(<card-id atau #issue>): alasan`, disebutkan di PR, dan tidak boleh menyamarkan AC yang diklaim selesai. Komentar `SAFETY:` menerangkan invariant yang sudah diverifikasi sesuai [1.2](01-language-and-types.md#12-cast-yang-dapat-dibuktikan).

```diff
- // TODO: add real storage later
- // Increment the count.
+ // DEFERRED(BE-S4-01): persistent storage belongs to the archive implementation card.
+ // Keep the previous archive visible until object deletion is confirmed.
```

### 10.3 Branch, commit, dan penyelesaian PR

**Gunakan identitas kartu/issue yang dapat ditelusuri, Conventional Commits, dan PR yang berisi bukti selesai.**

Alasan: riwayat perubahan dan klaim verifikasi dapat ditinjau ulang.

- Branch kartu: `<type>/<card-id>-<slug>`, misalnya `feat/BE-S1-02-program-management`.
- Branch issue tanpa kartu: `<type>/<issue-number>-<slug>`, misalnya `fix/123-login-timeout`.
- Pesan commit berbentuk `<type>(<scope>): <imperative subject>` dengan scope opsional. Cantumkan ID kartu atau `#issue` di subjek atau body.
- Pesan commit, judul PR, dan body PR memakai bahasa Inggris serta karakter ASCII. Jangan sertakan emoji, atribusi `Co-Authored-By`, atau baris generator.
- Isi setiap bagian `## Summary`, `## Card`, `## Tests`, dan `## Checklist`. Template PR belum tersedia; empat heading ini tetap menjadi struktur wajib. Jika template ditambahkan, isi seluruh bagiannya juga.
- PR kartu BE/FE serta issue `feat`/`fix` mengubah tes yang membuktikan perilaku. PR wiring mengubah tes pada `test/e2e/`. Chore TL/DB dan dokumentasi murni tidak memerlukan tes aplikasi bila tidak mengubah perilaku.
- Setiap AC yang diklaim terverifikasi pada PR disebutkan pada judul tes yang berubah dan dijalankan. Gunakan format AC proyek, termasuk `AC-MD-001.01` dan `AC-UMUM.01`. Jangan mengklaim AC lintas sprint selesai jika buktinya baru sebagian.
- Catat perintah dan hasil verifikasi, keterbatasan lingkungan, serta penundaan yang memiliki kartu/issue. Tidak ada tes `only`, `skip`, atau pekerjaan belum selesai tanpa penundaan yang dinyatakan.
- Review manual mengikuti checklist dan syarat skor minimal 9,5/10 pada [CLAUDE.md](../../CLAUDE.md#164-review-requirements-score-based-approval). Skor tidak menggantikan penyelesaian temuan atau bukti tes.

**(enforced)** Hook aktif memeriksa regex branch saat pre-push, regex subjek commit, ASCII pesan commit, dan teks terlarang saat commit-msg. CI memeriksa branch PR, subjek commit, teks terlarang, struktur PR, perubahan tes untuk branch fitur/bug, dan format AC. Untuk PR oleh `app/dependabot` atau `dependabot[bot]`, CI memeriksa judul dan namespace branch; metadata template dan tes aplikasi tidak diperlukan.

```diff
- git checkout -b feature/issue-12-program-studi
- git commit -m "update stuff"
+ git checkout -b feat/BE-S1-02-program-management
+ git commit -m "feat(master-data): implement program management [BE-S1-02]"
```

```pr-hygiene
branch: ^(feat|fix|chore|docs|refactor|test)/(?P<kind>BE|FE|TL|DB)-S\d+-\d+-[a-z0-9-]+$
branch: ^(?P<kind>feat|fix|chore|docs|refactor|test)/\d+-[a-z0-9-]+$
dependabot-branch: ^dependabot/[a-z0-9_-]+/[A-Za-z0-9._/-]+$
commit-subject: ^(feat|fix|chore|docs|refactor|test|perf)(\([a-z0-9-]+\))?: \S.{0,70}$
forbidden: Co-Authored-By
forbidden: Generated with
forbidden: Generated by
pr-heading: ## Summary
pr-heading: ## Card
pr-heading: ## Tests
pr-heading: ## Checklist
test-files: (\.test\.|\.spec\.|/tests?/)
e2e-files: ^test/e2e/
tests-required: BE FE feat fix
ac-id: \bAC-(?:[A-Z]+-)*(?:\d+(?:\.\d+)*|[A-Z]+\.\d+(?:\.\d+)*)\b
```
