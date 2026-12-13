export default function ClassGradesLoading(): React.JSX.Element {
  return (
    <main
      aria-busy="true"
      aria-label="Memuat lembar nilai"
      className="space-y-[13px]"
      role="status"
    >
      <div className="h-16 max-w-xl animate-pulse rounded-xl bg-[#e7edf3]" />
      <div className="h-[81px] animate-pulse rounded-card bg-[#e7edf3]" />
      <div className="h-10 animate-pulse rounded-lg bg-[#e7edf3]" />
      <div className="h-24 animate-pulse rounded-card bg-[#e7edf3]" />
      <div className="h-64 animate-pulse rounded-card bg-[#e7edf3]" />
      <p className="sr-only">Memuat lembar nilai...</p>
    </main>
  );
}
