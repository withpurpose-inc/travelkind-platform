// A signature of the Host conditions (docs/03 §1). Rows are only ever added.
import type { Answers } from "../content";
import type { TransactionContext } from "../ports";

export type AgreementDraft = Readonly<{
  organisationId: string;
  conditionsVersionId: string;
  signatoryName: string;
  signedByUserId: string;
  // A copy of the answers as they were signed.
  details: Answers;
  detailsFormVersion: number;
}>;

export type Agreement = Readonly<{
  id: string;
  organisationId: string;
  conditionsVersionId: string;
  // The label of the version signed, for showing.
  conditionsLabel: string;
  signatoryName: string;
  signedAt: Date;
}>;

export interface AgreementRepository {
  // Saves the signature, or answers with nothing when the organisation has signed
  // this version already.
  add(context: TransactionContext, draft: AgreementDraft): Promise<Agreement | undefined>;
  // The latest the organisation signed.
  latest(context: TransactionContext, organisationId: string): Promise<Agreement | undefined>;
}
