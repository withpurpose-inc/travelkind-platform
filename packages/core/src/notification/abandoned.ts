// Sign-in messages still queued when their job can no longer run: the queue drops
// one that is not run while its code is of use (docs/02, ADR-08).
import { recordDelivery, type Records } from "./record";
import type { NotificationRepository } from "./repository";
import { SIGN_IN_TEMPLATES } from "./rules";

type Abandoned = Readonly<{
  transaction: Records["transaction"];
  notifications: Records["notifications"] & Pick<NotificationRepository<string>, "queuedOlderThan">;
}>;

// Marks them failed, and answers with those it marked.
export async function giveUpAbandoned(records: Abandoned, afterSeconds: number): Promise<string[]> {
  const { transaction, notifications } = records;
  const found = await transaction.run((context) =>
    notifications.queuedOlderThan(context, SIGN_IN_TEMPLATES, afterSeconds),
  );
  const marked: string[] = [];
  for (const id of found) {
    if (await recordDelivery(records, id, { status: "failed" })) marked.push(id);
  }
  return marked;
}
