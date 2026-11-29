// What can become of a message (docs/03 §6).
export const NOTIFICATION_STATUSES = ["queued", "sent", "failed", "suppressed"] as const;

export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

// The result of an attempt to deliver a message.
export type Delivery =
  | Readonly<{ status: "sent"; provider: string; messageId: string }>
  // Not sent, and not to be: the recipient may not be emailed from here.
  | Readonly<{ status: "suppressed" }>
  // No attempts are left.
  | Readonly<{ status: "failed" }>
  // An attempt failed and another will follow.
  | Readonly<{ status: "queued"; error: string }>;

// Only a queued message is still to be sent.
export const isAwaitingDelivery = (status: NotificationStatus) => status === "queued";

// Whether the result of an attempt may be noted on a message as it now stands. A
// message that has left was sent, whatever was noted meanwhile. Every other
// result holds only while the message is still to be sent.
export const mayBecome = (from: NotificationStatus, to: NotificationStatus) =>
  to === "sent" ? from !== "sent" : isAwaitingDelivery(from);
