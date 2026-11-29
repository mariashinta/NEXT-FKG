import type { CourseDto, ProgramDto } from "@/modules/master-data";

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
    <dl className="grid gap-4 px-6 py-5 sm:grid-cols-2">
      {details.map((detail) => (
        <div className="min-w-0 rounded-xl bg-slate-50 px-4 py-3" key={detail.label}>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {detail.label}
          </dt>
          <dd className="mt-1 break-words text-sm font-semibold text-slate-900">{detail.value}</dd>
        </div>
      ))}
    </dl>
  );
}
