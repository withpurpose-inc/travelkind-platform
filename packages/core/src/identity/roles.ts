// What a user can be (docs/04). A user can hold more than one.
export const ROLES = ["volunteer", "host_member", "admin"] as const;

export type Role = (typeof ROLES)[number];

// The roles a person may choose for themselves as they register. Admin is given
// by invitation.
export const REGISTRATION_ROLES = ["volunteer", "host_member"] as const satisfies readonly Role[];

export type RegistrationRole = (typeof REGISTRATION_ROLES)[number];

export const isRegistrationRole = (role: string): role is RegistrationRole =>
  REGISTRATION_ROLES.some((one) => one === role);
