// Core's use cases for applications, wired to the app's own database.
import {
  applicationStanding,
  applyToPlacements,
  commitToPlacements,
  decideOnApplications,
  feeQuotes,
  readApplications,
  respondToApplications,
  supportNotes,
  tellOfApplication,
  type JobQueue,
  type NotificationRepository,
  type Role,
  type Transaction,
} from "@travelkind/core";
import {
  createApplicationRepository,
  createAuditLog,
  createFeeRepository,
  createOrganisationRepository,
  createPlacementRepository,
  createUserRepository,
} from "@travelkind/db";
import { announcing } from "./announcing";

type Dependencies = Readonly<{
  transaction: Transaction;
  notifications: NotificationRepository<Role>;
  jobs: JobQueue;
  // Told that a job is saved, so that it need not wait for the next run.
  onJobQueued: () => void;
  // PROVISIONAL (O10): the most applications a Volunteer may have sent and open.
  maxActive?: number;
}>;

export function applicationUseCases(given: Dependencies) {
  const { transaction, notifications, jobs, onJobQueued, maxActive } = given;
  const applications = createApplicationRepository();
  const organisations = createOrganisationRepository();
  const audit = createAuditLog();
  const placements = createPlacementRepository();
  const users = createUserRepository();
  const tell = tellOfApplication({ users, notifications, jobs, placements, organisations });
  const fees = feeQuotes({ fees: createFeeRepository() });
  const dependencies = { transaction, applications, audit };
  const apply = applyToPlacements({ ...dependencies, organisations, placements, tell, maxActive });
  const decide = decideOnApplications({ ...dependencies, organisations, placements, tell });
  const respond = respondToApplications({ ...dependencies, tell });
  // The Volunteer's, once selected: commit, which quotes the fee asked then.
  const { commit } = commitToPlacements({
    ...dependencies,
    fees,
    placements,
    tell,
  });
  const made = announcing(onJobQueued);
  return {
    // The Volunteer's own: start, save, send and throw away.
    apply: { ...apply, submit: made("submitted", apply.submit) },
    // Where a Volunteer stands with a placement, for its pages.
    standing: applicationStanding({ ...dependencies, organisations, placements }),
    commit: made("committed", commit),
    // The Host's: select, or not.
    decide: {
      select: made("decided", decide.select),
      notSelect: made("decided", decide.notSelect),
    },
    respond: {
      decline: made("responded", respond.decline),
      withdraw: made("responded", respond.withdraw),
    },
    notes: supportNotes(dependencies),
    read: readApplications({ ...dependencies, organisations, placements, users, fees }),
  };
}
