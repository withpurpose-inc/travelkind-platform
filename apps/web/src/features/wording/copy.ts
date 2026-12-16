// The wording of Admin's page for the words of the organisation form. Bracketed
// text is a placeholder: TravelKind writes the words.
import type { WordingAudience, WordingPart } from "@travelkind/core";
import { formsCopy } from "@/features/forms/copy";
import type { Typist, WordingFormKey } from "./forms";

export const wordingCopy = {
  // Each form has its own page, named and introduced for it.
  forms: {
    organisation_details: {
      title: "Organisation form wording",
      link: "Organisation form wording",
      intro:
        "[Change the words Hosts see on the organisation form. Labels also show when answers are reviewed. Questions and help text show only where an answer is typed. The questions themselves, and what is required, don't change here.]",
    },
    placement: {
      title: "Placement form wording",
      link: "Placement form wording",
      intro:
        "[Change the section help, labels and questions Hosts see on the placement form. Labels also show on previews, in review and on published placements. Questions and help text show only while a placement is being written. The questions themselves, and what is required, don't change here.]",
    },
    application: {
      title: "Application form wording",
      link: "Application form wording",
      intro:
        "[Change the section help, labels and questions Volunteers see on the application form. Labels also show to the Host and Admin reading an application. Questions and help text show only while an application is being written. The questions themselves, and what is required, don't change here.]",
    },
  } satisfies Record<WordingFormKey, Readonly<{ title: string; link: string; intro: string }>>,
  section: (number: number, label: string) => `Section ${number}: ${label}`,
  // What each piece of wording is called, and what the form shows it as.
  parts: { label: "Label", prompt: "Question", guidance: "Help text" } satisfies Record<
    WordingPart,
    string
  >,
  // Who sees each piece, so that nobody changes a label thinking it is only for entry.
  audience: {
    shared: "[Shared label]",
    // Only where an answer is typed, which is by whoever the form is for.
    entry: { host: "[Host entry only]", volunteer: "[Volunteer entry only]" },
  } satisfies Record<WordingAudience, string | Readonly<Record<Typist, string>>>,
  count: (typed: number, most: number | undefined) =>
    most === undefined ? `[${typed} characters]` : `[${typed} / ${most} characters]`,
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
