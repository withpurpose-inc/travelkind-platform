// The log of messages that Admin reads (docs/05): what became of each, and never
// whom it was for or what it carried.
import { holdsRole, type Actor, type Role } from "../identity";
import type { LoggedNotification, NotificationRepository } from "../notification";
import { pageQuery, toPage, type Page, type Transaction } from "../ports";
import { scrubText } from "../privacy";

type Dependencies = Readonly<{
  transaction: Transaction;
  notifications: Pick<NotificationRepository<Role>, "listPage">;
}>;

export function notificationLog({ transaction, notifications }: Dependencies) {
  // Nothing for anyone but Admin. What a provider said may repeat an address.
  return async (
    actor: Actor | undefined,
    page: number,
  ): Promise<Page<LoggedNotification> | undefined> => {
    if (!holdsRole(actor, "admin")) return undefined;
    const rows = await transaction.run((context) =>
      notifications.listPage(context, pageQuery(page)),
    );
    const scrubbed = rows.map((row) => ({
      ...row,
      error: row.error === undefined ? undefined : scrubText(row.error),
    }));
    return toPage(scrubbed, page);
  };
}
