// The wording of the Volunteer's dashboard. PROVISIONAL: taken from the
// wireframe (handoff dist/volunteer/). Bracketed text is a placeholder.
export const volunteerCopy = {
  eyebrow: "Volunteer overview",
  heading: "Your next step, at a glance.",
  intro: "This is where your profile, saved placements and applications come together.",
  status: { label: "Status", new: "New volunteer" },
  links: { overview: "Overview", find: "Find placements" },
  next: {
    eyebrow: "Your next action",
    title: "Find a placement that fits.",
    body: "Browse placements and add relevant skills, experience and availability when you apply.",
    action: "Find placements",
  },
  offer: {
    title: (placement: string) => `[You have been selected for ${placement}]`,
    body: "[Look over the placement and the fee, then decide whether to go ahead.]",
    action: "[Review your offer]",
  },
  stats: { label: "[Your numbers]", saved: "Saved placements", applications: "Applications" },
  journey: {
    title: "From interest to placement",
    stages: [
      "Explore",
      "Apply free",
      "Host review and selection",
      "Decide to proceed",
      "TravelKind fee",
      "Preparation",
    ],
    note: "Applying is free. The Host reviews and selects, then you decide whether to proceed before payment.",
    done: "[Done]",
  },
} as const;
