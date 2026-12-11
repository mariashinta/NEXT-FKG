export type AdminNavigationItem = {
  href: string;
  label: string;
};

export type AdminNavigationGroup = {
  label: string;
  items: readonly AdminNavigationItem[];
};

export type ActiveSemester = {
  id: string;
  startYear: number;
  endYear: number;
  term: "Ganjil" | "Genap";
};

export const adminNavigationGroups: readonly AdminNavigationGroup[] = [
  {
    label: "Workspace",
    items: [
      { href: "/dashboard", label: "Dashboard" },
      { href: "/kelas", label: "Manajemen Kelas" },
      { href: "/arsip/verifikasi", label: "Arsip" },
    ],
  },
  {
    label: "Data Master",
    items: [
      { href: "/master-data/program-studi", label: "Program Studi" },
      { href: "/master-data/tahun-ajaran", label: "Tahun Ajaran & Semester" },
      { href: "/master-data/mata-kuliah", label: "Mata Kuliah" },
      { href: "/master-data/mahasiswa", label: "Mahasiswa" },
      { href: "/master-data/dosen", label: "Dosen" },
    ],
  },
];

export function isNavigationItemActive(pathname: string | null, href: string): boolean {
  if (!pathname) {
    return false;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export function activeNavigationLabel(pathname: string | null): string | null {
  const activeItem = adminNavigationGroups
    .flatMap((group) => group.items)
    .find((item) => isNavigationItemActive(pathname, item.href));

  return activeItem?.label ?? null;
}

function compareSemesters(left: ActiveSemester, right: ActiveSemester): number {
  if (left.startYear !== right.startYear) {
    return right.startYear - left.startYear;
  }

  if (left.term !== right.term) {
    return left.term === "Ganjil" ? -1 : 1;
  }

  return left.id.localeCompare(right.id);
}

export function activeSemesterLabel(semesters: readonly ActiveSemester[]): string | null {
  const latest = semesters.reduce<ActiveSemester | null>(
    (current, candidate) =>
      current === null || compareSemesters(candidate, current) < 0 ? candidate : current,
    null,
  );

  if (!latest) {
    return null;
  }

  return `${latest.term} ${latest.startYear}/${latest.endYear}`;
}
