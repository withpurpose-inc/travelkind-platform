// How many applications there are in all, whatever each one's status.
import type { ApplicationCounts } from "@travelkind/core";

export const totalOf = (counts: ApplicationCounts) =>
  Object.values(counts).reduce((sum, held) => sum + held, 0);
