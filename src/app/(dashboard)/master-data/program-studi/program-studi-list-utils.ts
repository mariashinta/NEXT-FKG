import type { ProgramDto } from "@/modules/master-data";

type ProgramListPageState = { page: number; search: string; level: string };

export function sortPrograms(programs: ProgramDto[]): ProgramDto[] {
  return [...programs].sort(
    (left, right) => left.code.localeCompare(right.code) || left.id.localeCompare(right.id),
  );
}

export function programListPageHref(page: number, search: string, level: string): string {
  const params = new URLSearchParams();

  if (page > 1) params.set("page", String(page));

  if (search.trim()) params.set("search", search.trim());

  if (level) params.set("level", level);

  const query = params.toString();

  return query ? `/master-data/program-studi?${query}` : "/master-data/program-studi";
}

export function programListNavigationHref(
  current: ProgramListPageState,
  target: ProgramListPageState,
): string | null {
  const currentHref = programListPageHref(current.page, current.search, current.level);
  const targetHref = programListPageHref(target.page, target.search, target.level);

  return targetHref === currentHref ? null : targetHref;
}
