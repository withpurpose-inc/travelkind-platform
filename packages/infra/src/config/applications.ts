// Core's use cases for applications, wired to the app's own database.
import {
  applyToPlacements,
  commitToPlacements,
  feeQuotes,
  decideOnApplications,
  readApplications,
  respondToApplications,
  supportNotes,
  type Transaction,
} from "@travelkind/core";
import {
  createApplicationRepository,
  createFeeRepository,
  createAuditLog,
  createOrganisationRepository,
  createPlacementRepository,
  createUserRepository,
} from "@travelkind/db";

type Dependencies = Readonly<{
  transaction: Transaction;
  // PROVISIONAL (O10): the most applications a Volunteer may have sent and open.
  maxActive?: number;
}>;

export function applicationUseCases({ transaction, maxActive }: Dependencies) {
  const applications = createApplicationRepository();
  const organisations = createOrganisationRepository();
  const audit = createAuditLog();
  const dependencies = { transaction, applications, audit };
  return {
    // The Volunteer's own: start, save, send and throw away.
    apply: applyToPlacements({
      ...dependencies,
      organisations,
      placements: createPlacementRepository(),
      maxActive,
    }),
    // The Volunteer's, once selected: commit, which quotes the fee asked then.
    ...commitToPlacements({
      ...dependencies,
      fees: feeQuotes({ fees: createFeeRepository() }),
      // The notices of a commitment are #126's, which replaces this.
      tellCommitted: async () => undefined,
    }),
    // The Host's: select, or not.
    decide: decideOnApplications({ ...dependencies, organisations }),
    respond: respondToApplications(dependencies),
    notes: supportNotes(dependencies),
    read: readApplications({ ...dependencies, organisations, users: createUserRepository() }),
  };
}
