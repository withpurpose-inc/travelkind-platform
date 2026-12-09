// What a placement's submit form is told when it was refused, and what it is sent to.

export type SubmitState = Readonly<{
  // It was not submitted: answers are missing, or it changed since it was shown.
  problem?: "incomplete" | "stale";
}>;

export const NOT_SUBMITTED: SubmitState = {};

export type SubmitAction = (before: SubmitState, form: FormData) => Promise<SubmitState>;
