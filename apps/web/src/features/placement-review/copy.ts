// The wording of Admin's placement queue and review. PROVISIONAL: headings and
// short names are the wireframe's (handoff dist/admin/); bracketed text is a placeholder.
import type { PlacementDecision } from "@travelkind/core";
import { pagerWords } from "@/features/site/copy";

export const reviewCopy = {
  link: "Placements",
  queue: {
    eyebrow: "TravelKind review",
    title: "Placement review queue",
    intro: "Submitted placements appear here, separately from organisation joining.",
    back: "Admin dashboard",
    none: "[No placements to review.]",
    placement: "Placement",
    host: "Host",
    changed: "[Last changed]",
    status: "Status",
    // Beside the status of a live placement its Host is changing.
    live: "[Live]",
    review: "Review placement",
    unnamed: "[Not named yet]",
    pager: { label: "[Pages of placements]", ...pagerWords },
  },
  filter: {
    label: "Filter by status",
    all: "All submitted placements",
    apply: "Filter",
  },
  next: {
    eyebrow: "Suggested next action",
    title: "Review placements.",
    body: (waiting: number) =>
      `[${waiting} ${waiting === 1 ? "placement is" : "placements are"} waiting for TravelKind's review.]`,
    action: "Review placements",
  },
  stat: "[Placements awaiting review]",
  review: {
    eyebrow: "TravelKind review",
    title: "Review placement",
    intro: "Assess the host-defined need, contribution and practical arrangements.",
    back: "Placement review queue",
    assessment: "TravelKind assessment",
    note: "Internal Admin note",
    noteHint: "Internal notes do not appear in host-facing feedback.",
    noteOnly: "Admin only",
    message: "Message to host",
    messageHint: "Explain what needs changing. A message is required when requesting changes.",
    messageSeen: "Sent to the Host",
    saveNote: "Save note / mark under review",
    requestChanges: "Request changes",
    approve: "Approve and publish",
    history: "Submission history",
    outcome: "Outcome",
    decisions: {
      changes_requested: "Changes requested",
      approved: "Approved and published",
    } satisfies Record<PlacementDecision, string>,
    saved: "[Saved. The placement is under review.]",
    stale: {
      stale:
        "[This placement was changed by someone else, so nothing was saved. It is shown again below with what you typed.]",
      locked:
        "[This placement has been decided, so nothing was saved. Copy anything you want to keep, then reload the page.]",
    },
    unpublished: {
      images_missing:
        "[A picture of this placement can no longer be found, so nothing was decided. Ask the Host to add it again: request changes, and say so.]",
    },
    closed: "[This placement is not awaiting a decision.]",
    takeDown: "[Take down]",
    takingDown: "[Taking down]",
    takeDownHint:
      "[The public page goes, and the Host can no longer change it. Open applications are not affected.]",
  },
} as const;
