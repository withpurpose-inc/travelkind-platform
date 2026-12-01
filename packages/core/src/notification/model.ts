// Messages to people, and what became of them (docs/05).
import type { NotificationStatus } from "./state";

// "action" asks the recipient to do something. "information" does not.
export const NOTIFICATION_PURPOSES = ["action", "information"] as const;

export type NotificationPurpose = (typeof NOTIFICATION_PURPOSES)[number];

// A message to save, for one recipient. The caller names the recipient's role:
// roles belong to identity, which this feature does not import.
export type NotificationDraft<Role extends string> = Readonly<{
  eventType: string;
  // Saving a second message with the same key does nothing.
  dedupeKey?: string;
  recipientUserId?: string;
  recipientEmail: string;
  role: Role;
  templateKey: string;
  // What the template needs. Never links with tokens, or private notes.
  data: Readonly<Record<string, string>>;
  purpose: NotificationPurpose;
}>;

// A saved message, as far as sending it needs to know.
export type Notification = Readonly<{
  id: string;
  // Moves on each change, so that a change based on an older one is refused.
  version: number;
  status: NotificationStatus;
  recipientEmail: string;
  templateKey: string;
  data: Readonly<Record<string, string>>;
}>;
