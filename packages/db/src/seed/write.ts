// Saves the made-up records. What is there already is left as it is: running this
// again adds only what has been removed since, and the history is only ever added
// to (docs/03 §6).
//
// Not here: `auth_identity`, which belongs to a sign-in provider, and
// `field_set`, whose versions come from migrations (docs/03 §4).
//
// A table is written by its feature's repository. Content has none yet, so it is
// written here until it gets one.
import { SYSTEM_ACTOR, type TransactionContext } from "@travelkind/core";
import { createAuditLog } from "../repositories/audit";
import { createNotificationRepository } from "../repositories/notification";
import { createUserRepository } from "../repositories/user";
import { contentBlock, contentOverride } from "../schema/content";
import { sessionOf } from "../transaction";
import { BLOCK, MESSAGES, OVERRIDE, PEOPLE } from "./records";

async function writePeople(context: TransactionContext) {
  const users = createUserRepository();
  const history = createAuditLog();
  for (const { id, eventId, email, name, role } of PEOPLE) {
    const added = await users.add(context, { id, email, name });
    // Someone may hold the address already, under an ID of their own. Someone
    // whose address was changed since is found by the ID the seed gave them.
    const userId = added?.id ?? (await users.findByEmail(context, email))?.id ?? id;
    await users.grantRole(context, userId, role);
    // The history says that each person saved was added, and nothing about the
    // rest. One saved a second time, after being removed, keeps the first entry.
    if (!added) continue;
    await history.record(context, {
      id: eventId,
      actorRole: SYSTEM_ACTOR,
      action: "seed.person_added",
      entityType: "user",
      entityId: added.id,
    });
  }
}

async function writeMessages(context: TransactionContext) {
  const notifications = createNotificationRepository();
  for (const { draft, delivery } of MESSAGES) {
    const id = await notifications.add(context, draft);
    // Nothing comes back for one saved before.
    const added = id && (await notifications.find(context, id));
    if (added) await notifications.record(context, added, delivery);
  }
}

export async function writeFictionalRecords(context: TransactionContext): Promise<void> {
  const session = sessionOf(context);
  await writePeople(context);
  await writeMessages(context);
  await session.insert(contentBlock).values(BLOCK).onConflictDoNothing();
  await session.insert(contentOverride).values(OVERRIDE).onConflictDoNothing();
}
