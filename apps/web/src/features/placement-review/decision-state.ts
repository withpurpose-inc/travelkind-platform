// What the decision form is told after it was sent, and what it is sent to.
import type { Problem } from "@travelkind/core";

export type ReviewIntent = "note" | "changes" | "approve";

export const REVIEW_CONTROL = { intent: "tk.intent" } as const;

export type ReviewState = Readonly<{
  // The note was kept and the placement is under review: the form stays.
  saved?: boolean;
  // What is wrong, by the name of the box.
  problems?: Readonly<Partial<Record<"message" | "note", Problem | "required">>>;
  // The placement changed meanwhile, or was decided: nothing was saved.
  stale?: "stale" | "locked";
  // Approving was not done, and nothing was decided: an image to publish is gone.
  unpublished?: "images_missing";
  // What was typed, to be shown again.
  typed?: Readonly<{ message: string; note: string }>;
}>;

export const NOT_REVIEWED: ReviewState = {};

export type ReviewAction = (before: ReviewState, form: FormData) => Promise<ReviewState>;
