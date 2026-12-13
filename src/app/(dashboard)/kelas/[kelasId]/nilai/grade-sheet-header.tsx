import type { ClassContext } from "@/modules/classes";
import { ClassDetailHero } from "../../class-detail-hero";
import { ClassDetailTabs } from "../../class-detail-tabs";
import type { ClassInfoEditConfig } from "../../class-info-edit-button";
import { ClassInfoEditButton } from "../../class-info-edit-button";
import {
  ClassEditOptionsAlert,
  ClassPageHeader,
  classCard,
  classControl,
  classFieldLabel,
} from "../../class-patterns";
import type { GradeInputMethod } from "./grade-sheet-types";

function modeHint(mode: GradeInputMethod): string {
  if (mode === "huruf") {
    return "Pilih nilai huruf secara langsung. Nilai angka tidak dibuat otomatis; baris lain yang tidak diubah tetap tersimpan.";
  }

  return "Nilai huruf dihitung otomatis sesuai rentang konversi. Metode ini berlaku pada baris yang diubah.";
}

export function GradeSheetHeader({
  classItem,
  edit = null,
  editOptionsError = null,
}: {
  classItem: ClassContext;
  edit?: ClassInfoEditConfig | null;
  editOptionsError?: string | null;
}): React.JSX.Element {
  return (
    <>
      <ClassPageHeader
        description="Pilih cara input nilai: angka 0–100 atau nilai huruf, lalu simpan perubahan."
        eyebrow="Manajemen Kelas / evaluasi"
        title="Input Nilai"
      />

      <ClassDetailHero
        action={edit ? <ClassInfoEditButton classItem={classItem} config={edit} /> : undefined}
        classItem={classItem}
      />

      {editOptionsError ? <ClassEditOptionsAlert message={editOptionsError} /> : null}

      <ClassDetailTabs activeTab="grades" classId={classItem.id} />
    </>
  );
}

export function GradeSheetModeControls({
  mode,
  disabled,
  onModeChange,
}: {
  mode: GradeInputMethod;
  disabled: boolean;
  onModeChange: (mode: GradeInputMethod) => void;
}): React.JSX.Element {
  return (
    <>
      <section
        aria-label="Pemilihan metode penilaian"
        className={`${classCard} flex flex-col gap-2 p-[18px] min-[761px]:flex-row min-[761px]:items-end min-[761px]:gap-[18px]`}
      >
        <div className="grid w-full min-w-0 gap-1.5 min-[761px]:w-[260px] min-[761px]:shrink-0">
          <label className={classFieldLabel} htmlFor="score-entry-mode">
            Jenis input nilai
          </label>
          <select
            aria-describedby="score-mode-hint"
            className={`${classControl} w-full`}
            disabled={disabled}
            id="score-entry-mode"
            onChange={(event) => {
              onModeChange(event.currentTarget.value === "huruf" ? "huruf" : "angka");
            }}
            value={mode}
          >
            <option value="angka">Nilai angka</option>
            <option value="huruf">Nilai huruf</option>
          </select>
        </div>
        <p className="min-w-0 flex-1 text-[10px] leading-5 text-muted" id="score-mode-hint">
          {modeHint(mode)}
        </p>
      </section>

      <p className="rounded-[9px] border border-[#d9e8f2] bg-[#f3f9fc] px-[13px] py-[11px] text-[10px] leading-[1.5] text-[#315c78]">
        A ≥ 85 · B+ ≥ 75 · B ≥ 65 · C+ ≥ 55 · C ≥ 45 · D ≥ 35 · E &lt; 35. Nilai disimpan setelah
        konfirmasi.
      </p>
    </>
  );
}
