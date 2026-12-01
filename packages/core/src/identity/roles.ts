// What a user can be (docs/04). A user can hold more than one.
export const ROLES = ["volunteer", "host_member", "admin"] as const;

export type Role = (typeof ROLES)[number];

// The roles a person may choose for themselves as they register. Admin is given
// by invitation.
export const REGISTRATION_ROLES = ["volunteer", "host_member"] as const satisfies readonly Role[];

export type RegistrationRole = (typeof REGISTRATION_ROLES)[number];

export const isRegistrationRole = (role: string): role is RegistrationRole =>
  REGISTRATION_ROLES.some((one) => one === role);

// How much each role answers for. A role has to be given a place here.
const RANK: Readonly<Record<Role, number>> = { volunteer: 1, host_member: 2, admin: 3 };

// A person's roles, the one that answers for most first: where someone with
// more than one begins.
export const byRank = (roles: ReadonlyArray<Role>): Role[] =>
  [...roles].sort((one, other) => RANK[other] - RANK[one]);
