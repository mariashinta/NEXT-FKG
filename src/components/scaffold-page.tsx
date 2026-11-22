import Link from "next/link";

export type ScaffoldPageLink = {
  href: string;
  label: string;
};

type ScaffoldPageProps = {
  title: string;
  description: string;
  links?: ScaffoldPageLink[];
};

export function ScaffoldPage({
  title,
  description,
  links = [],
}: ScaffoldPageProps): React.JSX.Element {
  return (
    <main className="mx-auto w-full max-w-6xl p-6">
      <p className="text-sm font-medium text-slate-500">NEXT · Scaffold</p>
      <h1 className="mt-2 text-3xl font-semibold text-slate-950">{title}</h1>
      <p className="mt-3 max-w-2xl text-slate-600">{description}</p>
      {links.length > 0 ? (
        <nav aria-label="Tautan halaman terkait" className="mt-6 flex flex-wrap gap-3">
          {links.map((link) => (
            <Link
              className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-800 hover:bg-slate-50"
              href={link.href}
              key={link.href}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </main>
  );
}
