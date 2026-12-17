// How the one asking stands to applying to a placement, for its public page: a
// visitor, who is asked to sign up first, or a Volunteer, with what they have.
import type { ApplicationStatus } from "@travelkind/core";

export type Applying =
  Readonly<{ as: "visitor" }> | Readonly<{ as: "volunteer"; status?: ApplicationStatus }>;
