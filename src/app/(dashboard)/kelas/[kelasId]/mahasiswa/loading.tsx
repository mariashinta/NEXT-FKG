export default function ClassStudentsLoading(): React.JSX.Element {
  return (
    <main
      aria-busy="true"
      aria-label="Memuat roster kelas"
      className="space-y-[13px]"
      role="status"
    >
      <div className="h-16 max-w-xl animate-pulse rounded-xl bg-[#e7edf3]" />
      <div className="h-[81px] animate-pulse rounded-card bg-[#e7edf3]" />
      <div className="h-10 animate-pulse rounded-lg bg-[#e7edf3]" />
      <div className="h-16 animate-pulse rounded-card bg-[#e7edf3]" />
      <div className="h-10 animate-pulse rounded-lg bg-[#e7edf3]" />
      <div className="h-64 animate-pulse rounded-card bg-[#e7edf3]" />
      <p className="sr-only">Memuat roster mahasiswa...</p>
    </main>
  );
}
