// The wording of the placement search. Bracketed text is a placeholder:
// TravelKind writes the words. The labels are the wireframe's (D01).
export const searchCopy = {
  title: "Find a placement",
  eyebrow: "[Volunteer journey]",
  description: "[Search the volunteering placements TravelKind has approved.]",
  intro: "[Browse without an account. Applying is free; no full profile is needed to register.]",
  filters: {
    group: "Search and filter placements",
    q: {
      label: "Search by interest or skill",
      placeholder: "For example: records or communications",
    },
    mode: { label: "Delivery mode", all: "All modes" },
    location: { label: "Location", placeholder: "A country or city" },
    expertise: { label: "Expertise", all: "All expertise areas" },
    submit: "Search placements",
    clear: "Clear filters",
    applied: "Showing placements for",
    remove: (what: string) => `Remove ${what}`,
  },
  results: {
    label: "Placements found",
    count: (total: number) => (total === 1 ? "1 placement found" : `${total} placements found`),
  },
  card: {
    view: "View placement",
    commitment: "Commitment",
  },
  pager: {
    label: "Pages of placements",
    previous: "Previous",
    next: "Next",
    at: (page: number, pages: number) => `Page ${page} of ${pages}`,
  },
  none: {
    title: "[No placements match these filters.]",
    body: "[Try fewer words, or a different location or mode.]",
  },
  empty: {
    title: "[No placements are open yet.]",
    body: "[New placements are added as TravelKind approves them. Please check back soon.]",
  },
} as const;
