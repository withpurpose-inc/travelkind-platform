// What the conditions forms are told after they have been sent.
export type ConditionsState = Readonly<{
  error?: "invalid";
  // What was typed, to be shown again.
  label?: string;
  body?: string;
  // The label of the version that was added.
  made?: string;
}>;

type SigningError = "signatory" | "acknowledged" | "not_current" | "incomplete" | "no_conditions";

export type SigningState = Readonly<{
  error?: SigningError;
  signatoryName?: string;
}>;

export const NOTHING_ADDED: ConditionsState = {};
export const NOTHING_SIGNED: SigningState = {};
