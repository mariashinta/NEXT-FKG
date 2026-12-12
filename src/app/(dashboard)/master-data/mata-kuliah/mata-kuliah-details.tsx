import type { CourseDto, ProgramDto } from "@/modules/master-data";
import { masterDataFieldLabel } from "../master-data-patterns";

export function MataKuliahDetails({
  course,
  programs,
}: {
  course: CourseDto;
  programs: ProgramDto[];
}): React.JSX.Element {
  const program = programs.find((candidate) => candidate.id === course.programId);

  const details = [
    { label: "Kode mata kuliah", value: course.code },
    { label: "Nama mata kuliah", value: course.name },
    {
      label: "Program Studi",
      value: program ? `${program.code} · ${program.name}` : "Program Studi tidak ditemukan",
    },
  ];

  return (
    <dl className="grid gap-[13px] sm:grid-cols-2">
      {details.map((detail) => (
        <div
          className="min-w-0 rounded-lg border border-line bg-[#f8fafb] px-[13px] py-[11px]"
          key={detail.label}
        >
          <dt className={masterDataFieldLabel}>{detail.label}</dt>
          <dd className="mt-1 break-words text-[11px] font-bold text-ink">{detail.value}</dd>
        </div>
      ))}
    </dl>
  );
}
