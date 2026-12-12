import type { StudentDto } from "@/modules/master-data";

export type StudentStatusTone = "active" | "inactive" | "info" | "pending";

export const studentStatusOptions: ReadonlyArray<{
  label: string;
  tone: StudentStatusTone;
  value: StudentDto["status"];
}> = [
  { label: "Aktif", tone: "active", value: "aktif" },
  { label: "Cuti", tone: "info", value: "cuti" },
  { label: "Lulus", tone: "pending", value: "lulus" },
  { label: "Mengundurkan diri", tone: "inactive", value: "mengundurkan_diri" },
];

export function studentStatusMeta(status: StudentDto["status"]): {
  label: string;
  tone: StudentStatusTone;
} {
  return (
    studentStatusOptions.find((option) => option.value === status) ?? {
      label: status,
      tone: "pending",
    }
  );
}
