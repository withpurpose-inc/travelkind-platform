// Saving the organisation form, which makes the organisation the first time
// (docs/03 §1, §4).
import type { AuditLog } from "../audit";
import { saveSections, type Form, type SaveResult, type Submission } from "../content";
import type { Actor, Role } from "../identity";
import { StaleWriteError, type Transaction, type TransactionContext } from "../ports";
import { organisationForm } from "./form";
import { recordStatus } from "./history";
import type { Organisation } from "./model";
import { mayCreateOrganisation, mayEditDetails } from "./policy";
import type { OrganisationRepository } from "./repository";
import { statusFor } from "./state";

export type DetailsSubmission = Submission &
  Readonly<{
    // The version of the organisation that was filled in: none before the first
    // save.
    organisationVersion?: number;
  }>;

export type SaveDetailsResult =
  | Readonly<{ outcome: "saved"; organisation: Organisation }>
  | Exclude<SaveResult, { outcome: "saved" }>
  // The organisation has changed since the form was shown, in another tab or by
  // a release: show it again, with what was typed.
  | Readonly<{ outcome: "stale" }>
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
    sent: DetailsSubmission,
    link?: string,
  ): Promise<SaveDetailsResult> => {
    if (!actor) return { outcome: "denied" };
    try {
      return await transaction.run<SaveDetailsResult>(async (context) => {
        await organisations.lockMember(context, actor.userId);
        const found = await organisations.ofMember(context, actor.userId);
        const allowed = found ? mayEditDetails(actor, found) : mayCreateOrganisation(actor);
        if (!allowed) return { outcome: "denied" };
        const saved = { answers: found?.details ?? {}, active: found?.status === "active" };
        const result = saveSections(form, saved, sent);
        // A newer form explains more than a newer organisation does.
        if (result.outcome === "other_version") return result;
        if (found?.version !== sent.organisationVersion) return { outcome: "stale" };
        if (result.outcome === "refused") return result;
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
      });
    } catch (error) {
      // It changed between being read and being written.
      if (error instanceof StaleWriteError) return { outcome: "stale" };
      throw error;
    }
  };
}
