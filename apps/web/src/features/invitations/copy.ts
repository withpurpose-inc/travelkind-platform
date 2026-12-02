// The wording of inviting Admins and of accepting. Bracketed text is a
// placeholder: TravelKind writes the words.
import { INVITATION } from "@travelkind/core";

const DAYS = INVITATION.validSeconds / (24 * 60 * 60);

export const invitationsCopy = {
  title: "Admin users",
  link: "Admin users",
  invite: {
    title: "[Invite an Admin]",
    body: `[They get an email, and have ${DAYS} days to sign in with the address it was sent to. Then they set up their second step.]`,
    label: "Email address",
    submit: "[Send invitation]",
    sent: (email: string) => `[Invitation sent to ${email}.]`,
  },
  errors: {
    email: "[Enter one email address, such as name@example.com.]",
    admin: "[That person is an Admin already.]",
    invited: "[That address has been invited already, and the invitation is still open.]",
  },
  list: {
    title: "[Invitations]",
    none: "[No invitations yet.]",
    address: "Email address",
    status: "Status",
    sentOn: "Sent",
    until: "Until",
    withdraw: "[Withdraw]",
    withdrawing: (email: string) => `[Withdraw the invitation to ${email}]`,
    statuses: {
      pending: "[Open]",
      accepted: "[Accepted]",
      withdrawn: "[Withdrawn]",
      expired: "[Expired]",
    },
  },
  accept: {
    title: "[You have been invited to be an Admin]",
    body: "[Sign in with the email address this invitation was sent to. TravelKind emails you a code. Then you set up a second step, which Admins need.]",
    expired: "[An invitation lasts a limited time. If yours has ended, ask for a new one.]",
    next: "Sign in",
  },
} as const;
