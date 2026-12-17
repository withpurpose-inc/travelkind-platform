// What the form of a Volunteer's answer is told after it has been sent.
export type Answer = "commit" | "decline" | "withdraw" | "discard";

type AnswerProblem = "stale" | "locked" | "fee_changed" | "no_fee" | "unavailable";

export type AnswerState = Readonly<{ problem?: AnswerProblem }>;

export type AnswerAction = (state: AnswerState, form: FormData) => Promise<AnswerState>;

export const NOT_ANSWERED: AnswerState = {};

// The names of the form's own entries.
export const ANSWER_CONTROL = { intent: "intent", feeSetting: "feeSetting" } as const;
