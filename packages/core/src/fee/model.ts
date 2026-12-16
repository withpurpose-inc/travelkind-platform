// The fee TravelKind asks of a Volunteer who commits, as an Admin set it
// (docs/03 §3). A setting is never changed: a new one is added instead.
import type { Currency } from "./money";

export type FeeSetting = Readonly<{
  id: string;
  // In hundredths of the currency.
  amountMinor: number;
  currency: Currency;
  // Days after commitment that the fee falls due: 0 is straight away.
  daysAfterCommitment: number;
  // From when it is the one asked.
  effectiveFrom: Date;
  createdBy: string;
  createdAt: Date;
}>;

export type FeeDraft = Readonly<
  Pick<
    FeeSetting,
    "amountMinor" | "currency" | "daysAfterCommitment" | "effectiveFrom" | "createdBy"
  >
>;

// Where a setting stands against the others, as of a moment.
export type FeeStanding = "current" | "scheduled" | "superseded";
