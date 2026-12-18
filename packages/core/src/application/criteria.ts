// How Admin narrows the list of applications, read from what was asked for. What
// is no filter is left out, so that no address is an error.
import { dayAfter, isRecordId, startOfDay } from "../ports";
import type { Which } from "./reading";
import { APPLICATION_STATUSES, isSent, type ApplicationStatus } from "./state";

// What the list can be narrowed to by status: a draft has been sent to no one.
export const SENT_STATUSES: ReadonlyArray<ApplicationStatus> = APPLICATION_STATUSES.filter(isSent);

export type OverviewCriteria = Readonly<{
  status?: ApplicationStatus;
  organisationId?: string;
  placementId?: string;
  // The first and last day sent, both counted, as YYYY-MM-DD.
  from?: string;
  to?: string;
}>;

export type RawOverviewCriteria = Readonly<Partial<Record<keyof OverviewCriteria, string>>>;

export function overviewCriteriaOf(raw: RawOverviewCriteria): OverviewCriteria {
  const status = SENT_STATUSES.find((each) => each === raw.status);
  const id = (given?: string) => (given && isRecordId(given) ? given : undefined);
  const day = (given?: string) => (given && startOfDay(given) ? given : undefined);
  const read = {
    status,
    organisationId: id(raw.organisationId),
    placementId: id(raw.placementId),
    from: day(raw.from),
    to: day(raw.to),
  };
  return Object.fromEntries(Object.entries(read).filter(([, value]) => value !== undefined));
}

export function whichOf({ status, from, to, ...ids }: OverviewCriteria): Which {
  const last = to ? startOfDay(to) : undefined;
  return {
    ...ids,
    statuses: status && [status],
    sentFrom: from ? startOfDay(from) : undefined,
    sentBefore: last && dayAfter(last),
  };
}
