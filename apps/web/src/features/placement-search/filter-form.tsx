// The search and its filters. A form that asks by address, so that it works
// without scripts, and what was asked is kept in the address.
import { CRITERIA_TEXT_MAX, type Offered, type PlacementCriteria } from "@travelkind/core";
import { routes } from "@/features/site/routes";
import { ACTION_STYLE, SECONDARY_STYLE } from "@/ui/action-style";
import { SelectField } from "@/ui/form/select-field";
import { TextField } from "@/ui/form/text-field";
import { PageLink } from "@/ui/page-link";
import { PADDED_PANEL } from "@/ui/surface";
import { searchCopy } from "./copy";

const { filters } = searchCopy;

type Props = Readonly<{ criteria: PlacementCriteria; offered: Offered }>;

export function FilterForm({ criteria, offered }: Props) {
  return (
    <form
      action={routes.placements}
      method="get"
      role="search"
      aria-label={filters.group}
      className={PADDED_PANEL}
    >
      <div className="grid gap-x-5 wide:grid-cols-[2fr_1fr_1fr]">
        <TextField
          name="q"
          label={filters.q.label}
          placeholder={filters.q.placeholder}
          defaultValue={criteria.q}
          autoComplete="off"
          maxLength={CRITERIA_TEXT_MAX}
        />
        <SelectField
          name="mode"
          label={filters.mode.label}
          none={filters.mode.all}
          options={offered.modes}
          defaultValue={criteria.mode ?? ""}
        />
        <TextField
          name="location"
          label={filters.location.label}
          placeholder={filters.location.placeholder}
          defaultValue={criteria.location}
          autoComplete="off"
          maxLength={CRITERIA_TEXT_MAX}
        />
      </div>
      {offered.expertise.length > 0 && (
        <div className="wide:max-w-1/2">
          <SelectField
            name="expertise"
            label={filters.expertise.label}
            none={filters.expertise.all}
            options={offered.expertise}
            defaultValue={criteria.expertise ?? ""}
          />
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" className={`${ACTION_STYLE} max-wide:w-full`}>
          {filters.submit}
        </button>
        <PageLink
          href={routes.placements}
          prefetch={false}
          className={`${SECONDARY_STYLE} max-wide:w-full`}
        >
          {filters.clear}
        </PageLink>
      </div>
    </form>
  );
}
