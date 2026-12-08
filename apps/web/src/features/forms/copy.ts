// The wording every form shares. Bracketed text is a placeholder: TravelKind
// writes the words.
import type { Problem, SectionState } from "@travelkind/core";

export const formsCopy = {
  optional: "(optional)",
  notAnswered: "Not answered",
  yes: "Yes",
  section: (number: number, label: string) => `${String(number).padStart(2, "0")} · ${label}`,
  save: "[Save this section]",
  unsaved: "Unsaved changes",
  saved: "[Saved.]",
  summary: "[Please check these answers]",
  stateLabel: "Section status",
  progress: (done: number, total: number) => `[${done} of ${total} required sections complete]`,
  states: {
    not_started: "Not started",
    in_progress: "In progress",
    complete: "Complete",
  } satisfies Record<SectionState, string>,
  problems: {
    required: "[This answer is needed.]",
    wrong_kind: "[This answer is not of the right kind.]",
    too_long: "[This answer is too long.]",
    not_one_line: "[Answer on one line.]",
    unreadable_characters: "[This answer has characters that can't be read.]",
    not_an_email_address: "[Enter one email address, such as name@example.com.]",
    not_a_web_address: "[Enter a web address that starts with https://.]",
    not_a_choice: "[Choose from the options shown.]",
  } satisfies Record<Problem | "required", string>,
  stale: {
    locked:
      "[Not saved: this can no longer be changed. Copy anything you want to keep, then reload the page.]",
    stale:
      "[Your details were changed somewhere else while you were typing. They are shown again below with what you typed. Check them, then save.]",
    other_version:
      "[The questions were updated while you were typing. They are shown again below with what you typed. Check them, then save.]",
  },
} as const;
