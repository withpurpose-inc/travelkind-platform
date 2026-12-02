// How long an invitation to be an Admin can be taken up (docs/02, ADR-03). A
// proposal: a week is time enough to see the email, and short enough that an
// address nobody reads stops being a way in.
const DAY = 24 * 60 * 60;

export const INVITATION = { validSeconds: 7 * DAY } as const;
