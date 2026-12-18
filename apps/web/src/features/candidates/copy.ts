// The wording of a Host's candidates. PROVISIONAL: headings and short names are the
// wireframe's (handoff dist/host/applications/); bracketed text is a placeholder,
// for TravelKind to write.
const counted = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;
const placementsOf = (count: number) => counted(count, "placement", "placements");

export const candidatesCopy = {
  link: "Candidate applications",
  eyebrow: "Candidate applications",
  title: "Host candidate applications",
  intro:
    "Applications appear here as soon as Volunteers submit them to your placements. Review and select candidates directly; TravelKind can support you when needed.",
  none: "[No applications yet. They appear here once a Volunteer applies to one of your placements.]",
  backToAll: "[All candidate applications]",
  byPlacement: "Applications by placement",
  awaiting: (count: number, placements: number) =>
    `[${count} awaiting your decision, across ${placementsOf(placements)}]`,
  across: (placements: number) =>
    `[Across ${placementsOf(placements)}. Applications reach your organisation as soon as they are sent.]`,
  awaitingTitle: (count: number) => `[${count} awaiting your decision]`,
  stat: "Awaiting your decision",
  reviewAll: "Review candidates",
  reviewEvery: "Review all candidates",
  tally: (awaiting: number, total: number) =>
    `[${awaiting} awaiting your decision · ${counted(total, "application", "applications")}]`,
  allOf: (total: number) => `[All ${total} applications to this placement]`,
  review: "Review candidate",
  // The form's own headings speak to the Volunteer.
  sections: { application: "[Their application]" },
  view: "[View application]",
  status: {
    label: "[Application status]",
    statuses: {
      draft: "[Draft]",
      submitted: "Awaiting your decision",
      selected: "[Selected: the Volunteer to decide]",
      not_selected: "[Not selected]",
      declined: "[Declined by the Volunteer]",
      withdrawn: "[Withdrawn by the Volunteer]",
      committed: "[Committed]",
      paid: "[Paid]",
      cancelled: "[Cancelled]",
    },
  },
  activity: {
    title: "Activity",
    sent: "[Application sent]",
    selected: "[You selected this Volunteer]",
    notSelected: "[You did not select this Volunteer]",
    declined: "[The Volunteer declined]",
    withdrawn: "[The Volunteer withdrew]",
    committed: "[The Volunteer committed]",
  },
  contact: {
    title: "[How to reach them]",
    note: "[Shared with you because you selected them]",
  },
  decided: "Message to Volunteer",
  decision: {
    title: "[Your decision]",
    message: "Optional selection message; explanation required if not selecting",
    hint: "[The Volunteer reads this. A decision cannot be undone.]",
    select: "Select this Volunteer",
    notSelect: "Do not select",
    stale: {
      stale: "[Nothing was saved: the application changed. Check it, then decide.]",
      locked: "[Nothing was saved: the application can no longer be decided on.]",
      unavailable:
        "[Nothing was saved: this placement is no longer published, so it cannot be offered.]",
    },
  },
  inactive: "[Your organisation cannot decide on applications as it now stands.]",
  pager: {
    label: "[Pages of applications]",
    previous: "[Previous]",
    next: "[Next]",
    at: (page: number) => `[Page ${page}]`,
  },
} as const;
