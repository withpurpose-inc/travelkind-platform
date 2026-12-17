// Messages to people, and what became of them (docs/05).
import type { NotificationStatus } from "./state";

// "action" asks the recipient to do something. "information" does not.
export const NOTIFICATION_PURPOSES = ["action", "information"] as const;

export type NotificationPurpose = (typeof NOTIFICATION_PURPOSES)[number];

// What a message may say besides its template's words and what it carries: the
// number a record is known by, and what one person wrote to another.
export type NotificationDetails = Readonly<{ reference?: string; message?: string }>;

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

// What the log shows of a message: never its address or what it carries.
export type LoggedNotification = Readonly<{
  id: string;
  eventType: string;
  role: string;
  purpose: NotificationPurpose;
  status: NotificationStatus;
  createdAt: Date;
  sentAt?: Date;
  // Why the latest attempt failed, as the provider said, not yet scrubbed.
  error?: string;
}>;
