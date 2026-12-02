// An invitation to be an Admin (docs/02, ADR-03; docs/04).

// "pending" until it is settled: taken up, taken back, or found past its time.
export const INVITATION_STATUSES = ["pending", "accepted", "withdrawn", "expired"] as const;

export type InvitationStatus = (typeof INVITATION_STATUSES)[number];

export type AdminInvitation = Readonly<{
  id: string;
  // In the one spelling the app keeps addresses in.
  email: string;
  invitedBy: string;
  createdAt: Date;
  expiresAt: Date;
  status: InvitationStatus;
  // When it stopped being pending.
  settledAt?: Date;
}>;

// What is saved of a new invitation.
export type InvitationDraft = Readonly<Pick<AdminInvitation, "email" | "invitedBy" | "expiresAt">>;

// Whether it can still be taken up at this time.
export const isOpen = ({ status, expiresAt }: AdminInvitation, now: Date): boolean =>
  status === "pending" && now.getTime() < expiresAt.getTime();
