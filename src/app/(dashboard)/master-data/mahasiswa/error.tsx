"use client";

export default function MahasiswaError({
  retry,
}: {
  error: unknown;
  retry: () => void;
}): React.JSX.Element {
  return (
    <main className="space-y-4">
      <p
        className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        role="alert"
      >
        Daftar mahasiswa belum dapat dimuat.
      </p>
      <button
        className="min-h-11 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
        onClick={retry}
        type="button"
      >
        Coba lagi
      </button>
    </main>
  );
}
