// What the lists page's forms are told after they have been sent.
import type { TermProblem } from "@travelkind/core";

export type TermState = Readonly<{
  problem?: TermProblem | "stale";
  // What was typed, to be shown again.
  typed?: string;
  // What was done, in words: shown until the form is sent again.
  done?: string;
}>;

export const NOTHING_SENT: TermState = {};
