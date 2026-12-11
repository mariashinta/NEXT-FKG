"use client";

export function DashboardReloadButton({ label }: { label: string }): React.JSX.Element {
  return (
    <button
      className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-line bg-white px-3 text-[10px] font-bold text-navy transition hover:bg-[#f7fafc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
      onClick={() => window.location.reload()}
      type="button"
    >
      {label}
    </button>
  );
}
