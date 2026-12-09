// Where organisations are kept. packages/db implements this.
import type { Scope } from "../identity";
import type { TransactionContext } from "../ports";
import type { Organisation, OrganisationDetails } from "./model";
import type { OrganisationStatus } from "./state";

// A Volunteer's scope reaches no organisation.
export type OrganisationScope = Extract<Scope, { kind: "host" | "admin" }>;

export interface OrganisationRepository {
  // Waits until no other transaction holds the lock for this person, and holds
  // it until this one ends: so that two first saves make one organisation.
  lockMember(context: TransactionContext, userId: string): Promise<void>;
  // The organisation the person belongs to. There is at most one.
  ofMember(context: TransactionContext, userId: string): Promise<Organisation | undefined>;
  // Every organisation, newest first, `limit` of them from `offset`.
  listPage(
    context: TransactionContext,
    range: Readonly<{ limit: number; offset: number }>,
  ): Promise<ReadonlyArray<Organisation>>;
  // How many organisations are in each status that any is in.
  countByStatus(context: TransactionContext): Promise<Partial<Record<OrganisationStatus, number>>>;
  // Nothing for an organisation outside the scope, as for one that isn't there.
  find(
    context: TransactionContext,
    scope: OrganisationScope,
    id: string,
  ): Promise<Organisation | undefined>;
  // Those of the IDs that name an organisation, in no particular order.
  findMany(
    context: TransactionContext,
    ids: ReadonlyArray<string>,
  ): Promise<ReadonlyArray<Organisation>>;
  // A new organisation, with the person as its owner.
  create(
    context: TransactionContext,
    ownerId: string,
    values: OrganisationDetails,
  ): Promise<Organisation>;
  // Refused as a stale write when the organisation changed after it was read.
  save(
    context: TransactionContext,
    read: Organisation,
    values: OrganisationDetails,
  ): Promise<Organisation>;
  // Makes the organisation active, now. Refused as a stale write when it changed
  // after it was read.
  activate(context: TransactionContext, read: Organisation): Promise<Organisation>;
  // Every organisation that has not signed, kept from changing until the
  // transaction ends.
  lockUnsigned(context: TransactionContext): Promise<ReadonlyArray<Organisation>>;
}
