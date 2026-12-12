import { masterDataCard } from "../master-data-patterns";

export function SemesterLoading(): React.JSX.Element {
  return (
    <main
      aria-label="Memuat daftar semester"
      className="animate-pulse space-y-[13px]"
      role="status"
    >
      <span className="sr-only">Memuat daftar semester</span>
      <div className="space-y-2">
        <div className="h-2.5 w-20 rounded bg-[#dce4eb]" />
        <div className="h-8 w-64 max-w-full rounded bg-[#dce4eb]" />
        <div className="h-3 w-96 max-w-full rounded bg-[#e8edf1]" />
      </div>
      <div className={`${masterDataCard}`}>
        <div className="h-10 border-b border-line bg-[#fcfdfe]" />
        {Array.from({ length: 3 }, (_, index) => (
          <div className="border-b border-[#edf1f4] px-3.5 py-4" key={index}>
            <div className="h-4 w-2/3 rounded bg-[#eef3f7]" />
          </div>
        ))}
      </div>
    </main>
  );
}
