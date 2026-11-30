"use client";

type DosenErrorProps = {
  error: Error & { digest?: string };
  retry: () => void;
};

export default function DosenError({ retry }: DosenErrorProps): React.JSX.Element {
  return (
    <div className="space-y-4 rounded-2xl border border-rose-200 bg-rose-50 p-6" role="alert">
      <p className="text-sm font-medium text-rose-800">Data dosen belum dapat dimuat.</p>
      <button
        className="min-h-11 rounded-xl bg-rose-700 px-4 text-sm font-semibold text-white transition hover:bg-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-800"
        onClick={retry}
        type="button"
      >
        Coba lagi
      </button>
    </div>
  );
}
