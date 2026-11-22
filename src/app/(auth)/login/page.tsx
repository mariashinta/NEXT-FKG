export default function LoginPage(): React.JSX.Element {
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-medium text-slate-500">NEXT · FKG</p>
        <h1 className="mt-2 text-2xl font-semibold text-slate-950">Masuk</h1>
        <p className="mt-2 text-sm text-slate-600">Masuk sebagai Administrator Akademik.</p>
        <form className="mt-6 space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            Alamat surel
            <input
              autoComplete="username"
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2"
              name="email"
              type="email"
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Kata sandi
            <input
              autoComplete="current-password"
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2"
              name="password"
              type="password"
            />
          </label>
          <button
            className="w-full rounded-md bg-slate-900 px-4 py-2 font-medium text-white"
            type="button"
          >
            Masuk
          </button>
        </form>
      </section>
    </main>
  );
}
