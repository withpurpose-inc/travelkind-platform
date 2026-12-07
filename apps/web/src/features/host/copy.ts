// The wording of the Host's pages. PROVISIONAL: headings, short names and the
// journey are the wireframe's (handoff dist/host/); bracketed text is a placeholder.

export const hostCopy = {
  eyebrow: "Host organisation overview",
  heading: "Your organisation, your next step.",
  // Under the heading: the organisation, and what its standing asks of it.
  unnamed: "Your organisation",
  toDo: "Complete the next step below",
  ready: "Ready to develop placements",
  links: { overview: "Overview", details: "Organisation details", review: "Review details" },
  statusLabel: "Host status",
  notStarted: "Onboarding not started",
  nextAction: "Your next action",
  actions: {
    none: {
      title: "Start your organisation application.",
      body: "Tell TravelKind about your organisation, the support you need and your readiness to host volunteers responsibly.",
      link: "Start onboarding",
    },
    draft: {
      title: "Complete organisation details",
      body: "[Some answers are still needed before you can sign the conditions.]",
      link: "Complete organisation details",
    },
    ready_to_sign: {
      title: "Review your organisation details",
      body: "[Your details are complete. Check them, then sign the conditions.]",
      link: "Review organisation details",
    },
    active: {
      title: "Your organisation is active",
      body: "[Thank you for signing the conditions.]",
      link: "Review organisation details",
    },
  },
  profile: {
    title: "Organisation profile",
    name: "Organisation name",
    country: "Country / region",
    none: "Introduce your organisation.",
  },
  placements: {
    title: "Placements",
    about:
      "Once your organisation is active, develop placements around the expertise and contribution you need. TravelKind reviews each placement before publication.",
    create: "Create placement",
    active: "[Placements come next.]",
    locked: "[Available when your organisation is active.]",
  },
  journey: {
    title: "Three stages of the Host journey",
    stages: [
      "Create a minimal account and verify your email.",
      "Complete organisation details, review and sign conditions. Signing completes approval and activation.",
      "Add individual placements when needed. TravelKind reviews each placement before publication.",
    ],
    note: "No Host joining fee applies for MVP. Any local accommodation, meals or transport charges are paid directly to the host or provider.",
    done: "[Done]",
  },
  newlyRequired: {
    title: "[More details are needed]",
    body: "[The form now asks for answers that yours does not have yet. Please add them.]",
    link: "Complete organisation details",
  },
} as const;

export const organisationCopy = {
  back: "Host dashboard",
  eyebrow: "Organisation joining",
  title: "Introduce your organisation.",
  intro:
    "Tell us about your organisation, the need you have identified and your readiness to host skilled volunteers.",
  section: (number: number, label: string) => `${String(number).padStart(2, "0")} · ${label}`,
  review: { title: "Review organisation details", edit: "Edit organisation details" },
  sign: "Review and sign conditions",
  journey: "Your journey",
} as const;
