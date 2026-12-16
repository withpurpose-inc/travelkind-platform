import type { TaxonomyKind, TermProblem } from "@travelkind/core";

// The wording of the Admin lists page. Bracketed text is a placeholder:
// TravelKind writes the words.
export const taxonomyCopy = {
  admin: {
    title: "Lists",
    link: "Lists",
    intro:
      "[These lists are what Hosts choose from on a placement, and what Volunteers filter placements by. Retiring a term hides it from new choices and keeps it on the placements that already use it.]",
    // One part for each list, so that a list added in core cannot be left unnamed.
    kinds: {
      expertise: {
        title: "[Expertise areas]",
        body: "[The areas of expertise a placement can ask for.]",
      },
    } satisfies Readonly<Record<TaxonomyKind, Readonly<{ title: string; body: string }>>>,
    add: {
      title: "[Add a term]",
      label: "New term",
      hint: "[One short line, such as the name of an expertise area.]",
      submit: "[Add term]",
      done: (label: string) => `[Added “${label}”.]`,
    },
    list: {
      none: "[Nothing has been added to this list yet.]",
      term: "Term",
      status: "Status",
      changed: "Last changed",
      actions: "Actions",
      offered: "[Offered]",
      retired: "[Retired]",
      rename: "[Save name]",
      renameLabel: (label: string) => `Name of ${label}`,
      retire: "[Retire]",
      restore: "[Restore]",
      retireLabel: (label: string) => `Retire ${label}`,
      restoreLabel: (label: string) => `Restore ${label}`,
      renamed: "[Name saved.]",
    },
    pending: "Saving…",
    errors: {
      required: "[Type the words of the term.]",
      too_long: "[Use fewer characters.]",
      not_one_line: "[Use one line.]",
      unreadable_characters: "[Use only letters, numbers and ordinary punctuation.]",
      duplicate: "[A term with these words is offered already.]",
      stale: "[This list changed while you were reading it. It has been reloaded: look again.]",
    } satisfies Readonly<Record<TermProblem | "stale", string>>,
  },
} as const;
