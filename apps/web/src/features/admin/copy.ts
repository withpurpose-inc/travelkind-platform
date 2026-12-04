// The wording of Admin's workspace and its overview. PROVISIONAL: taken from the
// wireframe (handoff dist/admin/index.html).
export const adminCopy = {
  overviewLink: "Overview",
  eyebrow: "TravelKind Admin overview",
  title: "What needs your attention?",
  intro:
    "A platform-wide view of organisation progress, placement reviews and applications across every host organisation.",
  next: {
    eyebrow: "Suggested next action",
    title: "View organisation progress.",
    body: "Open the organisation directory to see details, email verification and recorded signing status.",
    action: "View organisations",
  },
  counts: { label: "[Organisations by status]", active: "Active hosts" },
  onboarding: {
    title: "Organisation onboarding",
    note: "Signing the conditions completes Host approval and activation. Each placement still requires TravelKind review.",
    all: "Open organisation directory →",
  },
  settings: "Settings",
} as const;
