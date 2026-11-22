export type Page<T> = {
  items: T[];
  page: number;
  limit: number;
  total: number;
};

export function emptyPage<T>(items: T[] = []): Page<T> {
  return { items, page: 1, limit: 25, total: items.length };
}
