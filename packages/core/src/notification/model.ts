// Messages to people, and what became of them (docs/05).

// "action" asks the recipient to do something. "information" does not.
export const NOTIFICATION_PURPOSES = ["action", "information"] as const;

export const NOTIFICATION_STATUSES = ["queued", "sent", "failed", "suppressed"] as const;
