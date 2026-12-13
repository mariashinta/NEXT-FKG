export default function ClassLecturersLoading(): React.JSX.Element {
  return (
    <main
      aria-busy="true"
      aria-label="Memuat penugasan dosen"
      className="space-y-[13px]"
      role="status"
    >
      <div className="h-16 max-w-xl animate-pulse rounded-xl bg-[#e7edf3]" />
      <div className="h-[81px] animate-pulse rounded-card bg-[#e7edf3]" />
      <div className="h-10 animate-pulse rounded-lg bg-[#e7edf3]" />
      <div className="h-10 animate-pulse rounded-lg bg-[#e7edf3]" />
      <div className="grid gap-[14px] nav:grid-cols-2">
        <div className="h-80 animate-pulse rounded-card bg-[#e7edf3]" />
        <div className="h-80 animate-pulse rounded-card bg-[#e7edf3]" />
      </div>
      <div className="h-36 animate-pulse rounded-card bg-[#e7edf3]" />
      <p className="sr-only">Memuat penugasan dosen...</p>
    </main>
  );
}
