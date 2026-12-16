// What the search found: how many, each as a card, and the way to the other
// pages; or why there are none.
import { isNarrowed, type Form, type ListingPage, type PlacementCriteria } from "@travelkind/core";
import { Pager } from "@/ui/pager";
import { EmptyState } from "@/ui/workspace/empty-state";
import { searchAddress } from "./address";
import { searchCopy } from "./copy";
import { ResultCard } from "./result-card";

const { results, none, empty, pager } = searchCopy;

type Props = Readonly<{ form: Form; criteria: PlacementCriteria; found: ListingPage }>;

export function Results({ form, criteria, found }: Props) {
  const { items, total, page, pages } = found;
  return (
    <section aria-label={results.label} className="mt-8">
      <p role="status" className="mb-4 text-small font-semibold">
        {results.count(total)}
      </p>
      {total === 0 ? (
        <EmptyState>
          {isNarrowed(criteria) ? (
            <>
              <p className="font-semibold">{none.title}</p>
              <p className="mt-1">{none.body}</p>
            </>
          ) : (
            <>
              <p className="font-semibold">{empty.title}</p>
              <p className="mt-1">{empty.body}</p>
            </>
          )}
        </EmptyState>
      ) : (
        <ul className="grid gap-4">
          {items.map((placement) => (
            <ResultCard key={placement.slug} form={form} placement={placement} />
          ))}
        </ul>
      )}
      <Pager
        label={pager.label}
        page={page}
        hasMore={page < pages}
        hrefFor={(next) => searchAddress({ ...criteria, page: next })}
        words={{ ...pager, at: (at) => pager.at(at, pages) }}
      />
    </section>
  );
}
