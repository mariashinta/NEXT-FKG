import { AlertTriangle } from "lucide-react";
import type { SemesterDto } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { activeSemesterLabel } from "./admin-navigation";

export type SemesterIndicatorState =
  | { status: "failed" }
  | { status: "empty" }
  | { status: "active"; label: string };

export function semesterIndicatorState(
  activeSemesters: Result<SemesterDto[]>,
): SemesterIndicatorState {
  if (!activeSemesters.ok) {
    return { status: "failed" };
  }

  const label = activeSemesterLabel(activeSemesters.data);

  return label ? { status: "active", label } : { status: "empty" };
}

export function AdminSemesterIndicator({
  state,
}: {
  state: SemesterIndicatorState;
}): React.JSX.Element | null {
  if (state.status === "empty") {
    return null;
  }

  if (state.status === "failed") {
    return (
      <span
        className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-line bg-warn-soft px-2 py-1 text-[10px] font-semibold text-warn"
        data-testid="semester-indicator-error"
        role="status"
      >
        <AlertTriangle aria-hidden="true" className="size-3 shrink-0" strokeWidth={2} />
        <span className="max-w-28 truncate nav:max-w-none">Semester aktif belum dapat dimuat.</span>
      </span>
    );
  }

  return (
    <span
      className="hidden items-center gap-2 rounded-full border border-line bg-[#fbfcfd] px-2.5 py-1.5 text-[10px] font-bold text-navy nav:inline-flex"
      data-testid="active-semester-indicator"
    >
      <span
        aria-hidden="true"
        className="size-[7px] rounded-full bg-[#30a16c] shadow-[0_0_0_3px_#e4f4eb]"
      />
      {state.label}
    </span>
  );
}
