// The wording of Admin's page for the words of the organisation form. Bracketed
// text is a placeholder: TravelKind writes the words.
import type { WordingPart } from "@travelkind/core";
import { formsCopy } from "@/features/forms/copy";

export const wordingCopy = {
  title: "Organisation form wording",
  link: "Organisation form wording",
  intro:
    "[Change the words Hosts see on the organisation form. Labels also show when answers are reviewed. Questions and help text show only where an answer is typed. The questions themselves, and what is required, don't change here.]",
  section: (number: number, label: string) => `Section ${number}: ${label}`,
  // What each piece of wording is called, and what the form shows it as.
  parts: { label: "Label", prompt: "Question", guidance: "Help text" } satisfies Record<
    WordingPart,
    string
  >,
  defaultIs: (words: string) => `Default: ${words}`,
  noDefault: "No default",
  changed: "[Changed from the default.]",
  save: "[Save wording]",
  reset: "[Reset to default]",
  done: {
    saved: "[Saved.]",
    reset: "[Reset to the default wording.]",
    unchanged: "[Nothing to change.]",
  },
  errors: {
    ...formsCopy.problems,
    stale:
      "[This wording was changed somewhere else while you were editing. The new wording is shown. Check it, then save again.]",
    gone: "[This part of the form no longer exists.]",
  },
} as const;
