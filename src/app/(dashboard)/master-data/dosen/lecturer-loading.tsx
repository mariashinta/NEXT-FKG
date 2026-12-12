import { masterDataCard } from "../master-data-patterns";

export function LecturerLoading(): React.JSX.Element {
  return (
    <main aria-busy="true" className="space-y-[13px]">
      <p className="sr-only" role="status">
        Memuat data dosen
      </p>
      <div aria-hidden="true" className="space-y-2">
        <div className="h-2.5 w-20 animate-pulse rounded bg-[#dce4eb]" />
        <div className="h-8 w-40 max-w-full animate-pulse rounded bg-[#dce4eb]" />
        <div className="h-3 w-80 max-w-full animate-pulse rounded bg-[#e8edf1]" />
      </div>
      <div aria-hidden="true" className="flex gap-2">
        <div className="h-10 flex-1 rounded-lg bg-[#eef3f7]" />
        <div className="h-10 w-44 rounded-lg bg-[#eef3f7]" />
      </div>
      <div aria-hidden="true" className={`${masterDataCard} animate-pulse`}>
        <div className="divide-y divide-[#edf1f4] px-3.5">
          {Array.from({ length: 5 }, (_, index) => (
            <div className="flex items-center gap-4 py-4" key={index}>
              <div className="h-3.5 w-32 animate-pulse rounded bg-[#dce4eb]" />
              <div className="h-3.5 flex-1 animate-pulse rounded bg-[#eef3f7]" />
              <div className="h-3.5 w-24 animate-pulse rounded bg-[#eef3f7]" />
              <div className="h-5 w-14 animate-pulse rounded-full bg-[#eef3f7]" />
              <div className="h-3.5 w-10 animate-pulse rounded bg-[#eef3f7]" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
