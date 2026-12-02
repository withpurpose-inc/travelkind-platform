// Signing the Host conditions, which makes the organisation active (docs/03 §1).
import type { AuditLog } from "../audit";
import { findingsFor, type Finding, type Form } from "../content";
import type { ConditionsRepository } from "../conditions";
import type { Actor, Role } from "../identity";
import { StaleWriteError, type Transaction, type TransactionContext } from "../ports";
import type { AgreementRepository } from "./agreement";
import { organisationForm } from "./form";
import { recordStatus } from "./history";
import type { Organisation } from "./model";
import { mayEditDetails, maySign } from "./policy";
import type { OrganisationRepository } from "./repository";

export type Signing = Readonly<{
  // The version the person was shown.
  conditionsVersionId: string;
  signatoryName: string;
  acknowledged: boolean;
}>;

export type SignResult =
  | Readonly<{ outcome: "signed"; organisation: Organisation }>
  // Signed already, whether by this call or another.
  | Readonly<{ outcome: "already_active" }>
  // The answers are not complete under the form as it is now.
  | Readonly<{ outcome: "incomplete"; findings: ReadonlyArray<Finding> }>
  | Readonly<{ outcome: "no_conditions" }>
  // The version shown is no longer the current one.
  | Readonly<{ outcome: "not_current" }>
  | Readonly<{ outcome: "invalid"; field: "signatory" | "acknowledged" }>
  | Readonly<{ outcome: "stale" }>
  | Readonly<{ outcome: "denied" }>;

// Told, in the transaction of the signing, that an organisation is now active.
export type Signed = (
  context: TransactionContext,
  actor: Actor,
  organisation: Organisation,
  link: string,
) => Promise<void>;

type Dependencies = Readonly<{
  transaction: Transaction;
  organisations: OrganisationRepository;
  conditions: ConditionsRepository;
  agreements: AgreementRepository;
  audit: AuditLog<Role>;
  // Left out, the app's own.
  form?: Form;
  onSigned?: Signed;
}>;

export function signConditions({
  transaction,
  organisations,
  conditions,
  agreements,
  audit,
  form = organisationForm(),
  onSigned,
}: Dependencies) {
  // `link` is the address in the message that tells the Host they are active.
  return async (actor: Actor | undefined, sent: Signing, link?: string): Promise<SignResult> => {
    if (!actor) return { outcome: "denied" };
    try {
      return await transaction.run<SignResult>(async (context) => {
        // Two signings by one person wait for each other.
        await organisations.lockMember(context, actor.userId);
        const found = await organisations.ofMember(context, actor.userId);
        if (!found || !mayEditDetails(actor, found)) return { outcome: "denied" };
        if (found.status === "active") return { outcome: "already_active" };
        const findings = findingsFor(form, found.details, "signing");
        if (!maySign(actor, found) || findings.length > 0)
          return { outcome: "incomplete", findings };
        const current = await conditions.current(context);
        if (!current) return { outcome: "no_conditions" };
        if (sent.conditionsVersionId !== current.id) return { outcome: "not_current" };
        const signatoryName = sent.signatoryName.trim();
        if (!signatoryName) return { outcome: "invalid", field: "signatory" };
        if (sent.acknowledged !== true) return { outcome: "invalid", field: "acknowledged" };
        const agreement = await agreements.add(context, {
          organisationId: found.id,
          conditionsVersionId: current.id,
          signatoryName,
          signedByUserId: actor.userId,
          details: found.details,
          detailsFormVersion: found.detailsFormVersion,
        });
        if (!agreement) return { outcome: "already_active" };
        const organisation = await organisations.activate(context, found);
        const by = { actorRole: "host_member", actorUserId: actor.userId } as const;
        await recordStatus(audit, context, { by, organisation, from: found.status });
        await audit.record(context, {
          ...by,
          action: "host_agreement.signed",
          entityType: "host_agreement",
          entityId: agreement.id,
        });
        if (onSigned && link) await onSigned(context, actor, organisation, link);
        return { outcome: "signed", organisation };
      });
    } catch (error) {
      // It changed between being read and being written.
      if (error instanceof StaleWriteError) return { outcome: "stale" };
      throw error;
    }
  };
}
