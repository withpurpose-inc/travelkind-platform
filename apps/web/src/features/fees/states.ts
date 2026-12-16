// What the fee form is told after it has been sent.
import type { FeeEntry, FeeFinding } from "@travelkind/core";

export type FeeState = Readonly<{
  findings?: ReadonlyArray<FeeFinding>;
  // What was typed, to be shown again.
  entry?: FeeEntry;
  // What was saved, as it is shown, and from when if that is still to come.
  saved?: Readonly<{ shown: string; from?: string }>;
}>;

export const NOTHING_SET: FeeState = {};
