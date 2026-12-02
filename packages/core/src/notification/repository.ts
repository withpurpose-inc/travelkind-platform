// Where notifications are kept. packages/db implements this.
import type { TransactionContext } from "../ports";
import type { LoggedNotification, Notification, NotificationDraft } from "./model";
import type { Delivery } from "./state";

export interface NotificationRepository<Role extends string> {
  // Saves the message as queued and answers with its ID, or with nothing when
  // one with the same dedupe key is already saved.
  add(context: TransactionContext, draft: NotificationDraft<Role>): Promise<string | undefined>;
  find(context: TransactionContext, id: string): Promise<Notification | undefined>;
  // The newest first, `limit` of them from `offset`.
  listPage(
    context: TransactionContext,
    range: Readonly<{ limit: number; offset: number }>,
  ): Promise<ReadonlyArray<LoggedNotification>>;
  // Notes the result of an attempt. Refused as a stale write when the message
  // changed after it was read.
  record(context: TransactionContext, read: Notification, delivery: Delivery): Promise<void>;
  // The messages of these templates saved at least that long ago and still to be
  // sent, by the data store's own clock.
  queuedOlderThan(
    context: TransactionContext,
    templateKeys: ReadonlyArray<string>,
    seconds: number,
  ): Promise<string[]>;
}

// What the check on delivery asks of the saved messages.
export interface DeliveryWatch {
  // Whether any message saved at least that long ago is still to be sent, by the
  // data store's own clock.
  hasQueuedFor(seconds: number): Promise<boolean>;
}
