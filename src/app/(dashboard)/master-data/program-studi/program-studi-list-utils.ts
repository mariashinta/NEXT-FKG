import type { ProgramDto } from "@/modules/master-data";

const PAGE_SIZE = 25;

export function sortPrograms(programs: ProgramDto[]): ProgramDto[] {
  return [...programs].sort(
    (left, right) => left.code.localeCompare(right.code) || left.id.localeCompare(right.id),
  );
}

export function filterPrograms(
  programs: ProgramDto[],
  search: string,
  level: string,
): ProgramDto[] {
  const query = search.trim().toLocaleLowerCase("id");

  return sortPrograms(
    programs.filter((program) => {
      const matchesSearch =
        !query ||
        program.code.toLocaleLowerCase("id").includes(query) ||
        program.name.toLocaleLowerCase("id").includes(query);

      const matchesLevel = !level || program.level === level;

      return matchesSearch && matchesLevel;
    }),
  );
}

export function paginatePrograms(programs: ProgramDto[], page: number) {
  const pageCount = Math.max(1, Math.ceil(programs.length / PAGE_SIZE));
  const currentPage = Math.min(Math.max(page, 1), pageCount);
  const visiblePrograms = programs.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return {
    currentPage,
    firstVisible: programs.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1,
    lastVisible: Math.min(currentPage * PAGE_SIZE, programs.length),
    pageCount,
    visiblePrograms,
  };
}

export function syncProgramFiltersToUrl(search: string, level: string, currentPage: number): void {
  const params = new URLSearchParams();

  if (search.trim()) params.set("search", search.trim());

  if (level) params.set("level", level);

  if (currentPage > 1) params.set("page", String(currentPage));

  const query = params.toString();
  const nextUrl = query ? window.location.pathname + "?" + query : window.location.pathname;

  window.history.replaceState(window.history.state, "", nextUrl);
}
