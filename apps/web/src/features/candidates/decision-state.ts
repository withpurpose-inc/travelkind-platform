// What a Host's decision form is told after it was sent, and what it is sent to.
import type { Problem } from "@travelkind/core";

export type Decision = "select" | "notSelect";

export const DECISION_CONTROL = { intent: "tk.intent" } as const;

export type DecisionState = Readonly<{
  // What is wrong with the message.
  problem?: Problem | "required";
  // The application changed meanwhile, or can no longer be decided on: nothing
  // was saved.
  stale?: "stale" | "locked" | "unavailable";
  // What was typed, to be shown again.
  typed?: string;
}>;

export const NOT_DECIDED: DecisionState = {};

export type DecisionAction = (before: DecisionState, form: FormData) => Promise<DecisionState>;
