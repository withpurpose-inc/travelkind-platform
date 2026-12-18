// How the list's filters are written in its address: what the form sends, the
// page reads and the pager keeps.
import {
  overviewCriteriaOf,
  type OverviewCriteria,
  type RawOverviewCriteria,
} from "@travelkind/core";
import { routes } from "@/features/site/routes";

export const FILTER_NAMES: Readonly<Record<keyof OverviewCriteria, string>> = {
  status: "status",
  organisationId: "host",
  placementId: "placement",
  from: "from",
  to: "to",
};

const NAMED = Object.entries(FILTER_NAMES) as ReadonlyArray<[keyof OverviewCriteria, string]>;

type Params = Readonly<Record<string, string | ReadonlyArray<string> | undefined>>;

// A name given twice is no answer.
export function criteriaAsked(params: Params): OverviewCriteria {
  const raw: RawOverviewCriteria = Object.fromEntries(
    NAMED.flatMap(([key, name]) => {
      const given = params[name];
      return typeof given === "string" ? [[key, given]] : [];
    }),
  );
  return overviewCriteriaOf(raw);
}

export function listAddress(criteria: OverviewCriteria): string {
  const query = new URLSearchParams(
    NAMED.flatMap(([key, name]) => {
      const value = criteria[key];
      return value ? [[name, value]] : [];
    }),
  ).toString();
  return query ? `${routes.adminApplications}?${query}` : routes.adminApplications;
}
