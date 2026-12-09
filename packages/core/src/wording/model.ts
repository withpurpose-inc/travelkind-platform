// The wording of a form that Admin can replace (docs/03 §4). The form itself
// stays in code: only its label, prompt and guidance can be changed.
import type { FormKey, Problem, Wording } from "../content";

// What an override applies to: one section or one field of a form.
export type WordingTarget = Readonly<{
  formKey: FormKey;
  target: "section" | "field";
  targetKey: string;
}>;

// The three pieces of wording. Each one left out keeps the default.
export const WORDING_PARTS = ["label", "prompt", "guidance"] as const;

export type WordingPart = (typeof WORDING_PARTS)[number];

// Who sees a piece: a label is read wherever the answer is (previews, review, the
// public page), a prompt and guidance only where the answer is typed.
export type WordingAudience = "shared" | "entry";

export const AUDIENCE_OF: Readonly<Record<WordingPart, WordingAudience>> = {
  label: "shared",
  prompt: "entry",
  guidance: "entry",
};

// What an override holds: a piece left out keeps the default.
export type WordingValues = Readonly<Partial<Record<WordingPart, string>>>;

export type WordingOverride = WordingTarget &
  WordingValues &
  Readonly<{
    id: string;
    // Moves on each change, so that a change based on an older one is refused.
    version: number;
  }>;

// What is wrong with a piece of wording.
export type WordingProblem = Problem | "required";

// Which pieces of wording each kind of target has: a section has no prompt.
export const PARTS_OF: Readonly<Record<WordingTarget["target"], ReadonlyArray<WordingPart>>> = {
  section: ["label", "guidance"],
  field: ["label", "prompt", "guidance"],
};

// One piece of wording as Admin sees it.
export type EditableWording = Readonly<{
  target: WordingTarget;
  // As Hosts see it now.
  current: Wording;
  defaults: Wording;
  // 0 where nothing was ever changed.
  version: number;
}>;
