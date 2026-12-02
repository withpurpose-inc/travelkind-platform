// What the form that invites an Admin is told after it has been sent.
type InviteError = "email" | "admin" | "invited";

export type InviteState = Readonly<{
  error?: InviteError;
  // What was typed, to be shown again.
  email?: string;
  // The address an invitation was sent to.
  invited?: string;
}>;

export const NOTHING_INVITED: InviteState = {};
