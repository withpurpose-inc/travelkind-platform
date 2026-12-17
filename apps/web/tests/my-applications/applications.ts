// Applications as a Volunteer's page tests are given them.
import type { ApplicationStatus, FeeOffer, MyApplication, MyListed } from "@travelkind/core";
import { applied } from "../candidates/candidates";

export const listed = (
  status: ApplicationStatus = "submitted",
  id = "a1",
  title = "Made-up placement",
): MyListed => ({
  application: applied(status, { id }),
  placement: { answers: { title }, slug: "records-7" },
});

export const OFFER: FeeOffer = {
  feeSettingId: "f1",
  amountMinor: 12500,
  currency: "GBP",
  daysAfterCommitment: 14,
};

export const NOTHING = { commit: false, decline: false, withdraw: false, discard: false };

// What may be done with one in each status, while its placement is published.
export const MAY: Readonly<Partial<Record<ApplicationStatus, MyApplication["may"]>>> = {
  draft: { ...NOTHING, discard: true },
  submitted: { ...NOTHING, withdraw: true },
  selected: { ...NOTHING, commit: true, decline: true, withdraw: true },
};

export const myApplication = (
  status: ApplicationStatus = "submitted",
  changes: Partial<MyApplication> = {},
): MyApplication => ({
  ...listed(status),
  offer: status === "selected" ? OFFER : undefined,
  may: MAY[status] ?? NOTHING,
  ...changes,
});
