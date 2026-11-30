// Saves the made-up records. What is there already is left as it is: running this
// again adds only what has been removed since, and the history is only ever added
// to (docs/03 §6).
//
// Not here: `auth_identity`, which belongs to a sign-in provider, and
// `field_set`, whose versions come from migrations (docs/03 §4).
//
// A table is written by its feature's repository. People, history and content have
// none yet, so they are written here until each gets one.
import { SYSTEM_ACTOR, type TransactionContext } from "@travelkind/core";
import { inArray } from "drizzle-orm";
import { createNotificationRepository } from "../repositories/notification";
import { auditEvent } from "../schema/audit";
import { contentBlock, contentOverride } from "../schema/content";
import { user, userRole } from "../schema/identity";
import { sessionOf, type Session } from "../transaction";
import { BLOCK, MESSAGES, OVERRIDE, PEOPLE } from "./records";

async function writePeople(session: Session) {
  // Answers with the people it saved, leaving out any who were there already.
  const added = await session
    .insert(user)
    .values(PEOPLE.map(({ id, email, name }) => ({ id, email, name })))
    .onConflictDoNothing()
    .returning({ id: user.id });
  const addresses = PEOPLE.map(({ email }) => email);
  const found = await session
    .select({ id: user.id, email: user.email })
    .from(user)
    .where(inArray(user.email, addresses));
  const ids = new Map(found.map(({ email, id }) => [email, id]));
  // Someone may hold the address already, under an ID of their own. Someone whose
  // address was changed since is found by the ID the seed gave them.
  const people = PEOPLE.map((each) => ({ ...each, id: ids.get(each.email) ?? each.id }));
  await session
    .insert(userRole)
    .values(people.map(({ id, role }) => ({ userId: id, role })))
    .onConflictDoNothing();
  await noteAdded(
    session,
    people.filter(({ id }) => added.some((one) => one.id === id)),
  );
}

// The history says that each person saved was added, and nothing about the rest.
async function noteAdded(session: Session, people: typeof PEOPLE) {
  if (people.length === 0) return;
  await session
    .insert(auditEvent)
    .values(
      people.map(({ id, eventId }) => ({
        id: eventId,
        actorRole: SYSTEM_ACTOR,
        action: "seed.person_added",
        entityType: "user",
        entityId: id,
      })),
    )
    // One saved a second time, after being removed, keeps the first entry.
    .onConflictDoNothing();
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
  await writePeople(session);
  await writeMessages(context);
  await session.insert(contentBlock).values(BLOCK).onConflictDoNothing();
  await session.insert(contentOverride).values(OVERRIDE).onConflictDoNothing();
}
