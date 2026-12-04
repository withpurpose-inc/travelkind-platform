// The way between the pages of a list.
import { SECONDARY_STYLE } from "./action-style";
import { PageLink } from "./page-link";

type Props = Readonly<{
  label: string;
  page: number;
  hasMore: boolean;
  // The address of a page.
  hrefFor: (page: number) => string;
  words: Readonly<{ previous: string; next: string; at: (page: number) => string }>;
}>;

export function Pager({ label, page, hasMore, hrefFor, words }: Props) {
  if (page === 1 && !hasMore) return null;
  return (
    <nav aria-label={label} className="mt-6 flex flex-wrap items-center gap-6 text-small">
      {page > 1 && (
        <PageLink href={hrefFor(page - 1)} className={SECONDARY_STYLE}>
          <span aria-hidden="true">←</span>
          {words.previous}
        </PageLink>
      )}
      <span aria-current="page">{words.at(page)}</span>
      {hasMore && (
        <PageLink href={hrefFor(page + 1)} className={SECONDARY_STYLE}>
          {words.next}
          <span aria-hidden="true">→</span>
        </PageLink>
      )}
    </nav>
  );
}
