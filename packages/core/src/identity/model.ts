// People and what they may see (docs/03 §1, docs/04). The app owns this,
// whichever auth provider signs a person in.
import type { Role } from "./roles";

export type User = Readonly<{
  id: string;
  // Moves on each change, so that a change based on an older one is refused.
  version: number;
  email: string;
  emailVerifiedAt?: Date;
  // When the app first kept them.
  createdAt: Date;
  // None at sign-up: it comes from the profile or the first application.
  name?: string;
}>;

export type UserDraft = Readonly<{
  // Left out, one is made.
  id?: string;
  email: string;
  name?: string;
}>;

// A sign-in provider's own record of a person. No rule reads what the ID says.
export type ProviderSubject = Readonly<{ provider: string; subject: string }>;

// Which user that record is.
export type AuthIdentity = ProviderSubject & Readonly<{ userId: string }>;

// The signed-in person something is done for. Nobody signed in has none.
export type Actor = Readonly<{
  userId: string;
  roles: ReadonlyArray<Role>;
  emailVerified: boolean;
}>;

// Which records a query may answer with. Every query for a Host's or a
// Volunteer's data takes one, so that none can be written without it.
export type Scope =
  | Readonly<{ kind: "volunteer"; userId: string }>
  | Readonly<{ kind: "host"; organisationId: string }>
  | Readonly<{ kind: "admin" }>;
