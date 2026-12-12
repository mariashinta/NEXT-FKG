"use client";

import { useState } from "react";
import type { SemesterDto } from "@/modules/master-data";
import { ClassShortcutDialog } from "./dashboard-class-shortcut-dialog";
import {
  classShortcutDefinitions,
  type ClassShortcutLoader,
  type ShortcutDestination,
} from "./dashboard-class-shortcut-types";

export type DashboardClassShortcutProps = {
  defaultSemesterId: string;
  load: ClassShortcutLoader;
  navigate?: (path: string) => void;
  semesters: SemesterDto[];
  semestersError?: string | null;
};

export function DashboardClassShortcutCard({
  defaultSemesterId,
  load,
  navigate = (path) => window.location.assign(path),
  semesters,
  semestersError = null,
}: DashboardClassShortcutProps): React.JSX.Element {
  const [destination, setDestination] = useState<ShortcutDestination | null>(null);

  return (
    <section
      aria-labelledby="dashboard-class-shortcuts-heading"
      className="rounded-card border border-line bg-surface p-[18px] shadow-card"
      data-testid="dashboard-class-shortcuts"
    >
      <h2
        className="font-heading text-sm font-bold tracking-[-0.2px] text-ink"
        id="dashboard-class-shortcuts-heading"
      >
        Akses Cepat Kelas
      </h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {classShortcutDefinitions.map(({ key, label }) => (
          <button
            className="min-h-10 flex-1 basis-auto rounded-lg border border-line bg-white px-3 text-[11px] font-bold text-navy transition hover:border-[#cbd7e2] hover:bg-[#f7fafc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
            key={key}
            onClick={() => setDestination(key)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>

      {destination ? (
        <ClassShortcutDialog
          defaultSemesterId={defaultSemesterId}
          destination={destination}
          initialError={semestersError}
          load={load}
          navigate={navigate}
          onClose={() => setDestination(null)}
          semesters={semesters}
        />
      ) : null}
    </section>
  );
}
