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
  applications: { title: "My applications", none: "[Applications come next.]" },
  saved: { title: "Saved placements", none: "[Saved placements come next.]" },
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
