// What the search is narrowed by, each with a way to take it off.
import type { Offered, PlacementCriteria } from "@travelkind/core";
import { PageLink } from "@/ui/page-link";
import { searchAddress } from "./address";
import { searchCopy } from "./copy";

const { filters } = searchCopy;

type FilterName = Exclude<keyof PlacementCriteria, "page">;

const labelOf = (choices: Offered["modes"], key: string | undefined) =>
  choices.find((choice) => choice.key === key)?.label;

// What each filter that is set says, and the search without that filter.
function appliedBy(criteria: PlacementCriteria, offered: Offered) {
  const without = (name: FilterName) => searchAddress({ ...criteria, [name]: undefined, page: 1 });
  const set: ReadonlyArray<{ name: FilterName; words: string | undefined }> = [
    { name: "q", words: criteria.q && `“${criteria.q}”` },
    { name: "mode", words: labelOf(offered.modes, criteria.mode) },
    { name: "location", words: criteria.location },
    { name: "expertise", words: labelOf(offered.expertise, criteria.expertise) },
  ];
  return set.flatMap(({ name, words }) => (words ? [{ name, words, href: without(name) }] : []));
}

export function AppliedFilters({
  criteria,
  offered,
}: Readonly<{ criteria: PlacementCriteria; offered: Offered }>) {
  const applied = appliedBy(criteria, offered);
  if (applied.length === 0) return null;
  return (
    <div className="mt-5 flex flex-wrap items-center gap-2 text-note">
      <span className="font-semibold">{filters.applied}</span>
      <ul aria-label={filters.applied} className="flex flex-wrap gap-2">
        {applied.map(({ name, words, href }) => (
          <li key={name}>
            <PageLink
              href={href}
              prefetch={false}
              aria-label={filters.remove(words)}
              className="tap-target max-w-full gap-2 rounded-pill [overflow-wrap:anywhere] border border-field bg-raised px-3.5 text-note font-semibold hover:bg-sunken"
            >
              {words}
              <span aria-hidden="true">×</span>
            </PageLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
