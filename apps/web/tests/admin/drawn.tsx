// Admin's overview as its tests draw it: only what a test says differs from a
// platform with nothing waiting.
import type { ListedApplication, Organisation } from "@travelkind/core";
import { AdminOverview } from "@/features/admin/overview";
import { render } from "../site/render";

export const organisation = (id: string, changes: Partial<Organisation> = {}): Organisation => ({
  id,
  version: 1,
  status: "draft",
  details: { organisation_name: `Trust ${id}` },
  detailsFormVersion: 1,
  memberIds: [],
  ...changes,
});

export const COUNTS = { active: 4, ready_to_sign: 2, draft: 7 };

export const overview = (
  organisations: Organisation[] = [],
  counts = COUNTS,
  awaiting = 0,
  signable = true,
  feeSet = true,
  latest: ReadonlyArray<ListedApplication> = [],
) =>
  render(
    <AdminOverview
      counts={counts}
      organisations={organisations}
      awaiting={awaiting}
      signable={signable}
      feeSet={feeSet}
      applications={{ total: latest.length, latest, hosts: new Map([["o1", "Made-up Trust"]]) }}
    />,
  );
