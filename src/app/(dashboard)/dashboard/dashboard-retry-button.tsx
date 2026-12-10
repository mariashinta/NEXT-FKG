"use client";

export function DashboardRetryButton(): React.JSX.Element {
  return (
    <button
      className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-rose-700 px-4 text-sm font-semibold text-white transition hover:bg-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-800"
      onClick={() => window.location.reload()}
      type="button"
    >
      Coba lagi
    </button>
  );
}
