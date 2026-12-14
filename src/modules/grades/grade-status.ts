import type { StatusNilai } from "./types";

export const ORDERED_STATUS_NILAI: readonly StatusNilai[] = ["belum_input", "sementara", "final"];

export const STATUS_NILAI_LABELS: Record<StatusNilai, string> = {
  belum_input: "Belum Input",
  sementara: "Sementara",
  final: "Final",
};

export const GRADE_STATUS_OPTIONS: readonly { value: StatusNilai; label: string }[] =
  ORDERED_STATUS_NILAI.map((value) => ({ value, label: STATUS_NILAI_LABELS[value] }));

export function statusNilaiLabel(status: StatusNilai): string {
  return STATUS_NILAI_LABELS[status];
}
