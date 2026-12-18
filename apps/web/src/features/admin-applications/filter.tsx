// Narrows the list of applications. A form that asks by address, so that it works
// without scripts and the choice is kept in the address.
import {
  referenceOf,
  SENT_STATUSES,
  type OverviewCriteria,
  type Placement,
} from "@travelkind/core";
import { directoryCopy } from "@/features/directory/copy";
import { titleOf } from "@/features/placements/names";
import { routes } from "@/features/site/routes";
import { SECONDARY_STYLE } from "@/ui/action-style";
import { SelectField } from "@/ui/form/select-field";
import { TextField } from "@/ui/form/text-field";
import { PageLink } from "@/ui/page-link";
import { PADDED_PANEL } from "@/ui/surface";
import { FILTER_NAMES } from "./address";
import { adminApplicationsCopy } from "./copy";

const { filter, status } = adminApplicationsCopy;

type Props = Readonly<{
  criteria: OverviewCriteria;
  // Every placement with an application, and each one's Host by ID.
  placements: ReadonlyArray<Placement>;
  hosts: ReadonlyMap<string, string>;
}>;

export function ApplicationFilter({ criteria, placements, hosts }: Props) {
  const choices = {
    status: SENT_STATUSES.map((key) => ({ key, label: status.statuses[key] })),
    organisationId: [...new Set(placements.map(({ organisationId }) => organisationId))]
      .map((key) => ({ key, label: hosts.get(key) ?? directoryCopy.organisations.unnamed }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    placementId: placements.map(({ id, number, answers }) => ({
      key: id,
      label: `${referenceOf(number)} · ${titleOf(answers)}`,
    })),
  };
  const select = (key: keyof typeof choices, label: string, none: string) => (
    <SelectField
      // Drawn afresh when the address changes, so that it shows what is asked.
      key={criteria[key] ?? key}
      name={FILTER_NAMES[key]}
      label={label}
      none={none}
      options={choices[key]}
      defaultValue={criteria[key] ?? ""}
    />
  );
  const day = (key: "from" | "to", label: string) => (
    <TextField
      key={criteria[key] ?? key}
      type="date"
      name={FILTER_NAMES[key]}
      label={label}
      defaultValue={criteria[key]}
    />
  );
  const narrowed = Object.keys(criteria).length > 0;
  return (
    <form
      action={routes.adminApplications}
      method="get"
      aria-label={filter.label}
      className={`mb-5 ${PADDED_PANEL}`}
    >
      <div className="grid grid-cols-1 gap-x-4 roomy:grid-cols-2 wide:grid-cols-3">
        {select("status", filter.status, filter.anyStatus)}
        {select("organisationId", filter.host, filter.anyHost)}
        {select("placementId", filter.placement, filter.anyPlacement)}
        {day("from", filter.from)}
        {day("to", filter.to)}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className={SECONDARY_STYLE}>
          {filter.apply}
        </button>
        {narrowed && (
          <PageLink
            href={routes.adminApplications}
            className="tap-target text-note text-link underline"
          >
            {filter.clear}
          </PageLink>
        )}
      </div>
    </form>
  );
}
