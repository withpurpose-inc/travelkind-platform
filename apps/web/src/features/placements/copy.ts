// The wording of a Host's placement pages. PROVISIONAL: headings and short names
// are the wireframe's (handoff dist/placements/); bracketed text is a placeholder.
import type { PlacementStatus } from "@travelkind/core";
import { pagerWords } from "@/features/site/copy";

export const placementsCopy = {
  title: "Your placements",
  link: "Placements",
  workspace: "Organisation workspace",
  create: "Create placement",
  nextAction: {
    title: "Develop a placement",
    body: "[Describe a need your organisation has identified. TravelKind reviews it before publication.]",
  },
  none: "[No placements yet.]",
  locked: "[Available when your organisation is active.]",
  all: "[All placements]",
  untitled: "Untitled draft",
  changed: "[Last changed]",
  status: "Status",
  statuses: {
    draft: "Draft",
    submitted: "Submitted",
    under_review: "Under review",
    changes_requested: "Changes requested",
    published: "Published",
    archived: "Archived",
  } satisfies Record<PlacementStatus, string>,
  actions: { continue: "Continue draft", revise: "Revise placement", view: "[View information]" },
  stats: {
    label: "[Your placements at a glance]",
    total: "Placements",
    awaiting: "[Awaiting TravelKind]",
    published: "Published",
  },
  pager: { label: "[Pages of placements]", ...pagerWords },
  editor: {
    back: "Host dashboard",
    eyebrow: "Individual placement",
    title: "Develop a placement",
    intro: "Start with the need your organisation has identified.",
    lastSaved: "Last saved",
    requested: "TravelKind requested changes",
    readOnly: "This submission is currently read-only.",
    sections: "[Sections]",
    done: "[Done]",
  },
} as const;
