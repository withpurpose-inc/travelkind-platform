// The notification log (docs/05).
import {
  isAwaitingDelivery,
  NOTIFICATION_STATUSES,
  type Delivery,
  type DeliveryWatch,
  type Notification,
  type NotificationRepository,
  type Role,
} from "@travelkind/core";
import { and, desc, eq, inArray, lte, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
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

// The statuses of a message still to be sent.
const AWAITING = NOTIFICATION_STATUSES.filter(isAwaitingDelivery);

// Still to be sent, and saved at least that long ago. The database's clock saved
// the time, so it also says how long ago that was.
const queuedSince = (seconds: number) =>
  and(
    inArray(notification.status, AWAITING),
    lte(notification.createdAt, sql`now() - make_interval(secs => ${seconds})`),
  );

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
  async listPage(context, { limit, offset }) {
    const rows = await sessionOf(context)
      .select()
      .from(notification)
      .orderBy(desc(notification.createdAt), desc(notification.id))
      .limit(limit)
      .offset(offset);
    return rows.map((row) => ({
      id: row.id,
      eventType: row.eventType,
      role: row.role,
      purpose: row.purpose,
      status: row.status,
      createdAt: row.createdAt,
      sentAt: row.sentAt ?? undefined,
      error: row.error ?? undefined,
    }));
  },
  async record(context, read, delivery) {
    await updateVersioned(sessionOf(context), notification, {
      id: read.id,
      readVersion: read.version,
      values: changes(delivery),
    });
  },
  async queuedOlderThan(context, templateKeys, seconds) {
    const found = await sessionOf(context)
      .select({ id: notification.id })
      .from(notification)
      .where(and(inArray(notification.templateKey, [...templateKeys]), queuedSince(seconds)));
    return found.map(({ id }) => id);
  },
});

// Read outside any transaction, by the check on delivery.
export const createDeliveryWatch = (database: NodePgDatabase): DeliveryWatch => ({
  async hasQueuedFor(seconds) {
    const found = await database
      .select({ id: notification.id })
      .from(notification)
      .where(queuedSince(seconds))
      .limit(1);
    return found.length > 0;
  },
});
