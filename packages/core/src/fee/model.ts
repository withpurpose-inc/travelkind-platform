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

// What a Volunteer is quoted when they commit: made once, from the setting that
// was current, and never changed after (docs/03 §3). Later settings do not touch it.
export type FeeQuote = Readonly<{
  id: string;
  applicationId: string;
  // The setting it was made from.
  feeSettingId: string;
  amountMinor: number;
  currency: Currency;
  // When the fee falls due.
  dueAt: Date;
  createdAt: Date;
}>;

export type FeeQuoteDraft = Readonly<
  Pick<FeeQuote, "applicationId" | "feeSettingId" | "amountMinor" | "currency" | "dueAt">
>;

// Where a setting stands against the others, as of a moment.
export type FeeStanding = "current" | "scheduled" | "superseded";
