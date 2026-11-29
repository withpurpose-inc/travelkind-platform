// Where notifications are kept. packages/db implements this.
import type { TransactionContext } from "../ports";
import type { Notification, NotificationDraft } from "./model";
import type { Delivery } from "./state";

export interface NotificationRepository<Role extends string> {
  // Saves the message as queued and answers with its ID, or with nothing when
  // one with the same dedupe key is already saved.
  add(context: TransactionContext, draft: NotificationDraft<Role>): Promise<string | undefined>;
  find(context: TransactionContext, id: string): Promise<Notification | undefined>;
  // Notes the result of an attempt. Refused as a stale write when the message
  // changed after it was read.
  record(context: TransactionContext, read: Notification, delivery: Delivery): Promise<void>;
}
