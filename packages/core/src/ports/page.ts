// A page of a list that is read a page at a time.
export const PAGE_SIZE = 20;

export type Page<Item> = Readonly<{
  items: ReadonlyArray<Item>;
  // From 1.
  page: number;
  hasMore: boolean;
}>;

// What a repository is asked for to fill page `page`: one more than a page, to
// tell whether another follows.
export const pageQuery = (page: number) => ({
  limit: PAGE_SIZE + 1,
  offset: (page - 1) * PAGE_SIZE,
});

export function toPage<Item>(rows: ReadonlyArray<Item>, page: number): Page<Item> {
  return { items: rows.slice(0, PAGE_SIZE), page, hasMore: rows.length > PAGE_SIZE };
}

// The page an address asks for: the first unless it names a whole number above 0.
export function pageNumberOf(asked: string | undefined): number {
  const number = /^\d{1,6}$/.test(asked ?? "") ? Number(asked) : 1;
  return number >= 1 ? number : 1;
}
