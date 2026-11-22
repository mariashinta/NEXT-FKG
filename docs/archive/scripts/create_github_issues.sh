#!/usr/bin/env bash

# Arsip historis. Pengganti: docs/task-breakdown/_index.md.
printf "%s\n" "Skrip ini diarsipkan dan tidak boleh membuat issue dari tugas lama." >&2
exit 1

# ==============================================================================
# Script Pembuat GitHub Milestones, Labels, dan Issues dari Arsip Tugas
# Repository: mariashinta/NEXT-FKG
# ==============================================================================

set -e

REPO="mariashinta/NEXT-FKG"

echo "🔍 Memeriksa status GitHub CLI..."
if ! command -v gh &> /dev/null; then
    echo "❌ GitHub CLI (gh) tidak ditemukan. Silakan pasang terlebih dahulu via 'brew install gh'."
    exit 1
fi

if ! gh auth status &> /dev/null; then
    echo "❌ GitHub CLI belum terautentikasi. Silakan jalankan 'gh auth login' terlebih dahulu."
    exit 1
fi

echo "✅ GitHub CLI siap. Target repository: $REPO"

# 1. Buat Milestones
echo "📌 Membuat Milestones..."
MILESTONES=(
  "Milestone 1: Fondasi & Data Master"
  "Milestone 2: Pengelolaan Kelas & Penugasan"
  "Milestone 3: Dokumen Operasional & Nilai"
  "Milestone 4: Pengarsipan & Pelacakan Berkas"
  "Milestone 5: Dasbor Operasional & Penguatan Lintas Fitur"
)

for m in "${MILESTONES[@]}"; do
  gh api "repos/$REPO/milestones" -f title="$m" --silent 2>/dev/null || true
done
echo "✅ Milestones berhasil disiapkan."

# 2. Buat Labels
echo "🏷️ Membuat Labels..."
LABELS=(
  "module:auth:1d76db:Modul Autentikasi"
  "module:master-data:0075ca:Modul Master Data"
  "module:kelas:0052cc:Modul Plotting Kelas & Penugasan"
  "module:operasional:bfdadc:Modul Operasional & Cetak Dokumen"
  "module:arsip:5319e7:Modul Pengarsipan & Verifikasi Berkas"
  "module:dashboard:d93f0b:Modul Dasbor Utama"
  "module:keamanan:b60205:Modul Keamanan & RLS"
  "module:konsistensi:fbca04:Modul Konsistensi Data"
  "module:reliabilitas:0e8a16:Modul Reliabilitas & Penanganan Error"
  "module:performa:c2e0c6:Modul Optimasi Performa"
  "backend:0e8a16:Tugas Sisi Server & DB"
  "frontend:1d76db:Tugas Sisi Klien & UI"
  "fullstack:6f42c1:Tugas Fullstack (BE + FE)"
  "priority:P0-blocker:b60205:Prioritas Tertinggi (Blocker)"
  "priority:P1-core:fbca04:Prioritas Utama (Fitur Inti)"
  "priority:P2-support:0e8a16:Prioritas Pendukung"
)

for l in "${LABELS[@]}"; do
  IFS=':' read -r name color desc <<< "$l"
  gh label create "$name" --color "$color" --description "$desc" --repo "$REPO" --force 2>/dev/null || true
done
echo "✅ Labels berhasil disiapkan."

# 3. Buat Issues dari script Bun
echo "🚀 Membuat seluruh Issues per nomor AC..."
bun -e '
const fs = require("fs");
const { execSync } = require("child_process");

const content = fs.readFileSync("docs/archive/tasks/TASKS_AC_BREAKDOWN.md", "utf-8");
const lines = content.split("\n");

let currentMilestone = "";
let count = 0;

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (line.startsWith("## 📌 Milestone")) {
    currentMilestone = line.replace("## 📌 ", "").split("(")[0].trim();
  }
  if (line.startsWith("| ") && line.includes("`AC-")) {
    const parts = line.split("|").map(s => s.trim()).filter(Boolean);
    if (parts.length >= 8) {
      const acId = parts[1].replace(/`/g, "");
      const title = `[${acId}] ${parts[2]}`;
      const moduleName = parts[3];
      const ref = parts[4];
      const be = parts[5];
      const fe = parts[6];
      const dep = parts[7];
      
      const body = `## 📋 Kriteria Penerimaan\n**ID:** \`${acId}\`\n**Modul:** ${moduleName}\n**Referensi Tugas:** ${ref}\n\n### 🔹 Backend (BE)\n- [ ] ${be}\n\n### 🔹 Frontend (FE)\n- [ ] ${fe}\n\n### 🧪 Verifikasi & Pengujian (TDD)\n- [ ] Unit test Vitest (RED -> GREEN -> REFACTOR)\n- [ ] Zero-impact verifikasi\n\n---\n**Ketergantungan:** ${dep}`;
      
      const modSlug = moduleName.toLowerCase().replace(/\s+/g, "-");
      const labels = `module:${modSlug},fullstack`;

      count++;
      console.log(`[${count}] Membuat issue: ${title}...`);
      
      try {
        const cmd = `gh issue create -R mariashinta/NEXT-FKG --title ${JSON.stringify(title)} --milestone ${JSON.stringify(currentMilestone)} --label ${JSON.stringify(labels)} --body ${JSON.stringify(body)}`;
        execSync(cmd, { stdio: "inherit" });
      } catch (err) {
        console.error(`Gagal membuat issue ${title}:`, err.message);
      }
    }
  }
}
console.log(`🎉 Selesai! Sebanyak ${count} issues berhasil diproses.`);
'
