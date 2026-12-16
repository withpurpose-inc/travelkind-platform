import { criteriaOf, offeredIn } from "@travelkind/core";
import type { Metadata } from "next";
import { AppliedFilters } from "@/features/placement-search/applied-filters";
import { searchCopy } from "@/features/placement-search/copy";
import { FilterForm } from "@/features/placement-search/filter-form";
import { Results } from "@/features/placement-search/results";
import { savingFor } from "@/server/saving";
import { rawCriteriaOf } from "@/server/search-params";
import { getServices } from "@/server/services";
import { Eyebrow } from "@/ui/eyebrow";

export const metadata: Metadata = { title: searchCopy.title, description: searchCopy.description };

// Made whole for each request: what is found depends on what was asked, and on
// what is published at the time.
export const instant = false;

export default async function Placements({ searchParams }: PageProps<"/placements">) {
  // Asked first: it is what makes the page one made for each request, and a build
  // has no database to ask.
  const raw = rawCriteriaOf(await searchParams);
  const { placements, forms } = getServices();
  const form = await forms.form("placement");
  const offered = offeredIn(form);
  const criteria = criteriaOf(raw, offered);
  const found = await placements.discover.search(criteria, form);
  const saving = await savingFor(found.items.map(({ slug }) => slug));
  return (
    <div className="page-column py-12">
      <header className="rise-in mb-8">
        <Eyebrow>{searchCopy.eyebrow}</Eyebrow>
        <h1 className="mb-4 text-heading font-medium leading-heading tracking-heading wide:text-title">
          {searchCopy.title}
        </h1>
        <p className="max-w-152.5 text-step">{searchCopy.intro}</p>
      </header>
      <FilterForm criteria={criteria} offered={offered} />
      <AppliedFilters criteria={criteria} offered={offered} />
      <Results form={form} criteria={criteria} found={found} saving={saving} />
    </div>
  );
}
