// The signatures of the Host conditions in PostgreSQL (docs/03 §1).
import type { Agreement, AgreementRepository } from "@travelkind/core";
import { desc, eq } from "drizzle-orm";
import { conditionsVersion, hostAgreement } from "../schema/organisation";
import { sessionOf, type Session } from "../transaction";

// The signature with the label of the version it was for.
async function withLabel(session: Session, id: string): Promise<Agreement | undefined> {
  const [found] = await session
    .select({ agreement: hostAgreement, label: conditionsVersion.label })
    .from(hostAgreement)
    .innerJoin(conditionsVersion, eq(conditionsVersion.id, hostAgreement.conditionsVersionId))
    .where(eq(hostAgreement.id, id));
  if (!found) return undefined;
  const { agreement, label } = found;
  return {
    id: agreement.id,
    organisationId: agreement.organisationId,
    conditionsVersionId: agreement.conditionsVersionId,
    conditionsLabel: label,
    signatoryName: agreement.signatoryName,
    signedAt: agreement.signedAt,
  };
}

export const createAgreementRepository = (): AgreementRepository => ({
  async add(context, draft) {
    const session = sessionOf(context);
    const [saved] = await session
      .insert(hostAgreement)
      .values({
        organisationId: draft.organisationId,
        conditionsVersionId: draft.conditionsVersionId,
        signatoryName: draft.signatoryName,
        acknowledged: true,
        signedByUserId: draft.signedByUserId,
        details: draft.details,
        detailsFieldSetVersion: draft.detailsFormVersion,
      })
      .onConflictDoNothing()
      .returning({ id: hostAgreement.id });
    return saved && withLabel(session, saved.id);
  },
  async latest(context, organisationId) {
    const session = sessionOf(context);
    const [found] = await session
      .select({ id: hostAgreement.id })
      .from(hostAgreement)
      .where(eq(hostAgreement.organisationId, organisationId))
      .orderBy(desc(hostAgreement.signedAt), desc(hostAgreement.id))
      .limit(1);
    return found && withLabel(session, found.id);
  },
});
