import Link from "next/link";

export default function HomePage(): React.JSX.Element {
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <Link className="rounded-md bg-slate-900 px-5 py-3 text-white" href="/login">
        Buka NEXT FKG
      </Link>
    </main>
  );
}
