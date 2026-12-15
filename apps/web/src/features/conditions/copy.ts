// The wording of the Host conditions pages. Bracketed text is a placeholder:
// TravelKind writes the words, and the conditions themselves.
export const conditionsCopy = {
  admin: {
    title: "Host conditions",
    link: "Host conditions",
    make: {
      title: "[Add a version]",
      body: "[The words of a version never change. Add a new version to change them.]",
      label: "Label",
      words: "Conditions text",
      current: "[Make it the current version]",
      submit: "[Add version]",
      done: (label: string) => `[Added ${label}.]`,
    },
    errors: { invalid: "[Give the version a label and its words.]" },
    // On the overview, while Hosts have nothing they can sign.
    missing: {
      title: "[No Host conditions are current]",
      body: "[Hosts cannot sign or be activated until a version of the conditions is made current.]",
      action: "[Add or choose a version]",
    },
    list: {
      title: "[Versions]",
      none: "[No versions yet.]",
      label: "Label",
      published: "Published",
      status: "Status",
      current: "[Current]",
      other: "[Not current]",
      choose: "[Make current]",
      choosing: (label: string) => `[Make current: ${label}]`,
    },
  },
  sign: {
    title: "[Sign the Host conditions]",
    back: "Review organisation details",
    version: "[Version]",
    none: "[There are no conditions to sign yet. Try again later.]",
    name: "[Signatory name and role]",
    acknowledge: "[I have read the conditions and accept them for my organisation.]",
    submit: "[Sign and activate]",
    errors: {
      signatory: "[Give the name of the person signing.]",
      acknowledged: "[Tick the box to accept the conditions.]",
      not_current:
        "[The conditions were updated while you were reading them. They are shown again below. Read them, then sign.]",
      incomplete: "[Some answers are needed before you can sign. Review your details first.]",
      no_conditions: "[There are no conditions to sign yet. Try again later.]",
    },
  },
} as const;
