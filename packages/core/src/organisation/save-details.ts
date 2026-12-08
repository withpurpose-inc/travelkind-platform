// Saving the organisation form, which makes the organisation the first time
// (docs/03 §1, §4).
import type { AuditLog } from "../audit";
import {
  saveRecordSections,
  type Form,
  type RecordSaveResult,
  type RecordSubmission,
} from "../content";
import type { Actor, Role } from "../identity";
import { unlessStale, type Transaction, type TransactionContext } from "../ports";
import { organisationForm } from "./form";
import { recordStatus } from "./history";
import type { Organisation } from "./model";
import { mayCreateOrganisation, mayEditDetails } from "./policy";
import type { OrganisationRepository } from "./repository";
import { statusFor } from "./state";

export type SaveDetailsResult =
  | Readonly<{ outcome: "saved"; organisation: Organisation }>
  // "stale": the organisation has changed since the form was shown, in another
  // tab or by a release.
  | Exclude<RecordSaveResult, { outcome: "saved" }>
  | Readonly<{ outcome: "denied" }>;

// Told, in the transaction of the save, that an organisation has just become
// ready to sign.
export type DetailsCompleted = (
  context: TransactionContext,
  actor: Actor,
  organisation: Organisation,
  link: string,
) => Promise<void>;

type Dependencies = Readonly<{
  transaction: Transaction;
  organisations: OrganisationRepository;
  audit: AuditLog<Role>;
  // Left out, the app's own.
  form?: Form;
  // Left out, nobody is told.
  onCompleted?: DetailsCompleted;
}>;

export function saveDetails({
  transaction,
  organisations,
  audit,
  form = organisationForm(),
  onCompleted,
}: Dependencies) {
  // `link` is the address in the message that tells the person they are ready.
  return async (
    actor: Actor | undefined,
    sent: RecordSubmission,
    link?: string,
  ): Promise<SaveDetailsResult> => {
    if (!actor) return { outcome: "denied" };
    return unlessStale(
      transaction.run<SaveDetailsResult>(async (context) => {
        await organisations.lockMember(context, actor.userId);
        const found = await organisations.ofMember(context, actor.userId);
        const allowed = found ? mayEditDetails(actor, found) : mayCreateOrganisation(actor);
        if (!allowed) return { outcome: "denied" };
        const record = {
          answers: found?.details ?? {},
          holds: found?.status === "active" ? ("signing" as const) : undefined,
          version: found?.version,
        };
        const result = saveRecordSections(form, record, sent);
        if (result.outcome !== "saved") return result;
        const values = {
          status: statusFor(form, result.answers, found?.status),
          details: result.answers,
          detailsFormVersion: form.version,
        };
        const organisation = found
          ? await organisations.save(context, found, values)
          : await organisations.create(context, actor.userId, values);
        const by = { actorRole: "host_member", actorUserId: actor.userId } as const;
        await recordStatus(audit, context, { by, organisation, from: found?.status });
        const completed =
          organisation.status === "ready_to_sign" && found?.status !== "ready_to_sign";
        if (completed && onCompleted && link) await onCompleted(context, actor, organisation, link);
        return { outcome: "saved", organisation };
      }),
    );
  };
}
