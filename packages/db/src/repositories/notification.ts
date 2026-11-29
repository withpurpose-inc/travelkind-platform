// The notification log (docs/05).
import type { Delivery, Notification, NotificationRepository, Role } from "@travelkind/core";
import { eq, sql } from "drizzle-orm";
import { notification } from "../schema/notification";
import { sessionOf } from "../transaction";
import { updateVersioned } from "../versioned-update";

// What each result of an attempt changes.
const changes = (delivery: Delivery) => {
  switch (delivery.status) {
    case "sent":
      return {
        status: delivery.status,
        provider: delivery.provider,
        providerMessageId: delivery.messageId,
        sentAt: sql`now()`,
        // Left by an attempt that failed.
        error: null,
      };
    case "queued":
      return { status: delivery.status, error: delivery.error };
    // The last error, if any, says why.
    case "failed":
    case "suppressed":
      return { status: delivery.status };
  }
};

export const createNotificationRepository = (): NotificationRepository<Role> => ({
  async add(context, draft) {
    // Named one by one: an object with more than a draft holds is still a draft
    // to the types, and must not set the other columns.
    const { eventType, dedupeKey, recipientUserId, recipientEmail } = draft;
    const { role, templateKey, data, purpose } = draft;
    const [saved] = await sessionOf(context)
      .insert(notification)
      .values({
        eventType,
        dedupeKey,
        recipientUserId,
        recipientEmail,
        role,
        templateKey,
        data,
        purpose,
      })
      .onConflictDoNothing({ target: notification.dedupeKey })
      .returning({ id: notification.id });
    return saved?.id;
  },
  async find(context, id) {
    const [found] = await sessionOf(context)
      .select({
        id: notification.id,
        version: notification.version,
        status: notification.status,
        recipientEmail: notification.recipientEmail,
        templateKey: notification.templateKey,
        data: notification.data,
      })
      .from(notification)
      .where(eq(notification.id, id));
    // Only this repository writes the column, with what a draft holds.
    return found && { ...found, data: found.data as Notification["data"] };
  },
  async record(context, read, delivery) {
    await updateVersioned(sessionOf(context), notification, {
      id: read.id,
      readVersion: read.version,
      values: changes(delivery),
    });
  },
});
