// What a user can be (docs/04). A user can hold more than one.
export const ROLES = ["volunteer", "host_member", "admin"] as const;

export type Role = (typeof ROLES)[number];
