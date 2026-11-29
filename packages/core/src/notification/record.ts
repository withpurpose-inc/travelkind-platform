// Noting the result of an attempt on a message, as it stands by then.
import type { Transaction } from "../ports";
import type { NotificationRepository } from "./repository";
import { mayBecome, type Delivery } from "./state";

// Nothing here saves a message, so the roles it was saved with don't matter.
export type Records = Readonly<{
  transaction: Transaction;
  notifications: Pick<NotificationRepository<string>, "find" | "record">;
}>;

// Says whether the result was noted.
export const recordDelivery = (
  { transaction, notifications }: Records,
  id: string,
  delivery: Delivery,
) =>
  transaction.run(async (context) => {
    const current = await notifications.find(context, id);
    if (!current || !mayBecome(current.status, delivery.status)) return false;
    await notifications.record(context, current, delivery);
    return true;
  });
