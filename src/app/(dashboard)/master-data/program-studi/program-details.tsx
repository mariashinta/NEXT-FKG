import type { ProgramDto } from "@/modules/master-data";

export function ProgramDetails({ program }: { program: ProgramDto }): React.JSX.Element {
  const details = [
    { label: "Kode", value: program.code },
    { label: "Nama program studi", value: program.name },
    { label: "Jenjang", value: program.level },
    { label: "Kapasitas", value: String(program.defaultCapacity) },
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
