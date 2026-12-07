// The wording of the role areas. PROVISIONAL: taken from the wireframe (handoff
// dist/volunteer/, host/ and admin/). Bracketed text is a placeholder.
export const rolesCopy = {
  areas: {
    volunteer: { name: "Volunteer", eyebrow: "Your workspace", title: "Volunteer dashboard" },
    host_member: {
      name: "Host",
      eyebrow: "Organisation workspace",
      title: "Host organisation dashboard",
    },
    admin: { name: "Admin", eyebrow: "TravelKind workspace", title: "TravelKind Admin dashboard" },
  },
  publicHome: "Public homepage",
  signedInAs: "Signed in as",
  account: "Your account",
  open: (title: string) => `Open ${title}`,
} as const;
