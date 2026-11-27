"use client";

import { Search } from "lucide-react";
import { useState } from "react";

type ProgramStudiFilterFormProps = {
  initialLevel: string;
  initialSearch: string;
};

export function ProgramStudiFilterForm({
  initialLevel,
  initialSearch,
}: ProgramStudiFilterFormProps): React.JSX.Element {
  const [search, setSearch] = useState(initialSearch);
  const [level, setLevel] = useState(initialLevel);

  return (
    <form
      action="/master-data/program-studi"
      className="flex flex-col gap-3 sm:flex-row"
      method="get"
    >
      <label className="relative min-w-0 flex-1">
        <span className="sr-only">Cari kode atau nama program studi</span>
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          size={17}
        />
        <input
          aria-label="Cari kode atau nama program studi"
          className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10"
          name="search"
          onChange={(event) => setSearch(event.currentTarget.value)}
          placeholder="Cari kode atau nama program studi"
          type="search"
          value={search}
        />
      </label>
      <label className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-600 sm:w-52">
        <span className="sr-only">Filter jenjang</span>
        <select
          aria-label="Filter jenjang"
          className="w-full bg-transparent text-base text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          name="level"
          onChange={(event) => setLevel(event.currentTarget.value)}
          value={level}
        >
          <option value="">Semua jenjang</option>
          <option value="PPDGS">PPDGS</option>
          <option value="S2">S2</option>
          <option value="S3">S3</option>
        </select>
      </label>
      <button
        className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        type="submit"
      >
        Terapkan filter
      </button>
    </form>
  );
}
