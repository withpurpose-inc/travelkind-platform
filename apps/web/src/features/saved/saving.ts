// How the one asking stands to a list of placements: a visitor, who is asked to
// sign up first, or a Volunteer, with those they have saved.
export type Saving =
  Readonly<{ as: "visitor" }> | Readonly<{ as: "volunteer"; saved: ReadonlySet<string> }>;
