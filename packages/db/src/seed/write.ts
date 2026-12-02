// Saves the made-up records. What is there already is left as it is: running this
// again adds only what has been removed since, and the history is only ever added
// to (docs/03 §6).
//
// Not here: `auth_identity`, which belongs to a sign-in provider, and
// `field_set`, whose versions the release step publishes (docs/03 §4).
//
// A table is written by its feature's repository. Wording overrides have none
// yet, so one is written here until they get theirs.
import { SYSTEM_ACTOR, type TransactionContext } from "@travelkind/core";
import { createAuditLog } from "../repositories/audit";
import { createConditionsRepository } from "../repositories/conditions";
import { createContentRepository } from "../repositories/content";
import { createNotificationRepository } from "../repositories/notification";
import { createUserRepository } from "../repositories/user";
import { contentOverride } from "../schema/content";
import { hostAgreement, organisation } from "../schema/organisation";
import { sessionOf } from "../transaction";
import { BLOCK, CONDITIONS, MESSAGES, ORGANISATIONS, OVERRIDE, PEOPLE } from "./records";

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

// A version to sign, where there is none: one made since is left as it is.
async function writeConditions(context: TransactionContext) {
  const conditions = createConditionsRepository();
  if (!(await conditions.current(context))) await conditions.add(context, CONDITIONS);
}

// An organisation in each status, the active one with its signature. Written
// here, since an organisation is made through a person's first save, and these
// belong to nobody.
async function writeOrganisations(context: TransactionContext) {
  const session = sessionOf(context);
  const signedBy = PEOPLE.find(({ role }) => role === "host_member");
  const signed = await createConditionsRepository().current(context);
  for (const { id, status, details } of ORGANISATIONS) {
    const [added] = await session
      .insert(organisation)
      .values({
        id,
        status,
        details,
        detailsFieldSetVersion: 1,
        activatedAt: status === "active" ? new Date() : undefined,
      })
      .onConflictDoNothing()
      .returning({ id: organisation.id });
    if (!added || status !== "active" || !signed || !signedBy) continue;
    await session
      .insert(hostAgreement)
      .values({
        organisationId: id,
        conditionsVersionId: signed.id,
        signatoryName: "[Fictional] Signatory",
        acknowledged: true,
        signedByUserId: signedBy.id,
        details,
        detailsFieldSetVersion: 1,
      })
      .onConflictDoNothing();
  }
}

export async function writeFictionalRecords(context: TransactionContext): Promise<void> {
  await writePeople(context);
  await writeMessages(context);
  await writeConditions(context);
  await writeOrganisations(context);
  await createContentRepository().addDefault(context, BLOCK);
  await sessionOf(context).insert(contentOverride).values(OVERRIDE).onConflictDoNothing();
}
