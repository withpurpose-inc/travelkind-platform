// Where applications are kept. packages/db implements this.
import type { Scope } from "../identity";
import type { TransactionContext } from "../ports";
import type { Application, ApplicationChange, SupportNote } from "./model";
import type { ApplicationStatus } from "./state";

// What a query reaches: a Volunteer's own, those to a Host's placements that were
// sent, or all that were sent.
export type ApplicationScope = Scope;
export type AdminScope = Extract<Scope, { kind: "admin" }>;

export type ApplicationQuery = Readonly<{
  statuses?: ReadonlyArray<ApplicationStatus>;
  placementId?: string;
  limit: number;
  offset: number;
}>;

export type ApplicationCounts = Partial<Record<ApplicationStatus, number>>;

export type NewApplication = Pick<
  Application,
  "placementId" | "volunteerId" | "placementSubmissionId" | "formVersion"
>;

export interface ApplicationRepository {
  // A new draft, with the next number. Nothing when the Volunteer has an
  // application to that placement already, whatever its status.
  create(context: TransactionContext, values: NewApplication): Promise<Application | undefined>;
  // Nothing for an application outside the scope, as for one that isn't there.
  find(
    context: TransactionContext,
    scope: ApplicationScope,
    id: string,
  ): Promise<Application | undefined>;
  // Those within the scope, the latest changed first.
  list(
    context: TransactionContext,
    scope: ApplicationScope,
    query: ApplicationQuery,
  ): Promise<ReadonlyArray<Application>>;
  // How many of those within the scope are in each status that any is in.
  countByStatus(context: TransactionContext, scope: ApplicationScope): Promise<ApplicationCounts>;
  // Refused as a stale write when the application changed after it was read.
  update(
    context: TransactionContext,
    read: Application,
    change: ApplicationChange,
  ): Promise<Application>;
  // Removes a draft. Refused as a stale write when it changed after it was read,
  // and never removes one that has been sent.
  discard(context: TransactionContext, read: Application): Promise<void>;
  addNote(
    context: TransactionContext,
    values: Pick<SupportNote, "applicationId" | "adminUserId" | "body">,
  ): Promise<SupportNote>;
  // Only Admin's scope reaches the notes, the latest first.
  notesOf(
    context: TransactionContext,
    scope: AdminScope,
    applicationId: string,
  ): Promise<ReadonlyArray<SupportNote>>;
}
