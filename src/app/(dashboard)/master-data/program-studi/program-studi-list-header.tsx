type ProgramStudiListHeaderProps = {
  filteredCount: number;
  totalCount: number;
  loadError: string | null;
};

export function ProgramStudiListHeader({
  filteredCount,
  totalCount,
  loadError,
}: ProgramStudiListHeaderProps): React.JSX.Element {
  if (loadError) {
    return <h2 className="text-base font-semibold text-slate-950">Semua program studi</h2>;
  }

  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-base font-semibold text-slate-950">Semua program studi</h2>
        <p className="mt-1 text-sm text-slate-500">{filteredCount} program studi terdaftar</p>
      </div>
      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
        {totalCount} total
      </span>
    </div>
  );
}
