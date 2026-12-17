// The app's services, wired to the adapters the settings ask for. Apps get these
// and never the database or an adapter itself (docs/02 §2).
import { rolesOfAccount } from "@travelkind/core";
import {
  createAuthIdentityRepository,
  createContentRepository,
  createDatabase,
  createHealthDatabase,
  createMediaRepository,
  createNotificationRepository,
  createPlacementRepository,
  createRateLimitCleanup,
  createRateLimiter,
  createUserRepository,
} from "@travelkind/db";
import { createPgBossJobQueue } from "../adapters/jobs/pg-boss";
import { MAINTENANCE_SECONDS } from "../adapters/jobs/pg-boss/boss";
import { createHealthChecks } from "../health/checks";
import { withAppMaintenance } from "../jobs/maintenance";
import { mediaHandlers } from "../jobs/media-handlers";
import { mediaSweep } from "../jobs/media-sweep";
import { notificationHandlers } from "../jobs/notification-handlers";
import { QUEUES } from "../jobs/queues";
import { queueTestEmail } from "../jobs/test-email";
import { createJobTrigger } from "../jobs/trigger-access";
import { drainSoon, triggeredRun } from "../jobs/triggered-run";
import { runWorker } from "../jobs/worker-run";
import { createMessageRenderer } from "../messages/render";
import { accountUseCases } from "./account";
import { applicationUseCases } from "./applications";
import { directoryUseCases } from "./directory";
import { feeUseCases } from "./fees";
import { formUseCases } from "./forms";
import { taxonomyUseCases } from "./taxonomy";
import { wordingUseCases } from "./wording";
import { invitationUseCases } from "./invitations";
import { operatorUseCases } from "./operator";
import { organisationUseCases } from "./organisations";
import { placementUseCases } from "./placements";
import { createAuthProvider } from "./auth-provider";
import { createEmailSender } from "./email-sender";
import { createObjectStorage } from "./storage-adapter";
import { ConfigError, type Config } from "./load-config";

// A worker runs maintenance as often as a queue can be gone over.
const MAINTAIN_EVERY_MS = MAINTENANCE_SECONDS * 1000;
// How long a health check waits on the database: well within a monitor's patience.
const HEALTH_ANSWER_MS = 3000;

type Options = Readonly<{
  // Told of what goes wrong away from any request.
  report: (error: Error) => void;
  // Runs work once the request at hand has been answered. Left out, it starts at
  // once, and nobody waits for it.
  afterResponse?: (work: () => Promise<void>) => void;
}>;

export function createServices(
  config: Config,
  { report, afterResponse = (work) => void work().catch(report) }: Options,
) {
  const reportLoss = (cause: Error) => report(new Error("Database connection lost", { cause }));
  const database = createDatabase({ ...config.database, reportLoss });
  const healthDatabase = createHealthDatabase({
    url: config.database.url,
    answerWithinMs: HEALTH_ANSWER_MS,
    reportLoss,
  });
  const notifications = createNotificationRepository();
  const { transaction } = database;
  // Where uploaded files are kept; none until STORAGE_PROVIDER is set.
  const storage = createObjectStorage(config.storage);
  const jobs = withAppMaintenance({
    // A pool of its own, as large as the database's.
    jobs: createPgBossJobQueue({ ...config.database, queues: QUEUES, reportError: report }),
    transaction,
    notifications,
    rateLimits: createRateLimitCleanup(transaction),
    sweepMedia:
      storage && mediaSweep({ storage, media: createMediaRepository(), transaction, report }),
    report,
  });
  const handlers = {
    ...notificationHandlers({
      transaction,
      notifications,
      sender: createEmailSender(config.email),
      render: createMessageRenderer({ transaction, content: createContentRepository() }),
      report,
    }),
    ...mediaHandlers({ transaction, placements: createPlacementRepository(), storage, report }),
  };
  // Only in trigger mode.
  const trigger =
    config.jobs.mode === "trigger"
      ? {
          secret: config.jobs.triggerSecret,
          run: { jobs, handlers, runSeconds: config.jobs.runSeconds },
        }
      : undefined;
  const auth = createAuthProvider(config, {
    pool: database.pool,
    rolesOf: rolesOfAccount({
      transaction,
      identities: createAuthIdentityRepository(),
      users: createUserRepository(),
    }),
    report,
  });
  const wording = wordingUseCases({ transaction });
  const forms = formUseCases({ transaction });
  let closing: Promise<void> | undefined;

  // Call after saving a change that queued a job. A worker needs no telling.
  const runJobsSoon = async () => {
    if (trigger) await drainSoon(trigger.run);
  };

  const disconnect = async () => {
    await jobs.close();
    await Promise.all([database.close(), healthDatabase.close()]);
  };

  return {
    // Where people reach the app, and how a request says who sent it.
    app: config.app,
    // Signing in, for core's rules.
    auth,
    // Registering, signing in and out, and who a request is from.
    account: accountUseCases({
      auth,
      transaction,
      notifications,
      jobs,
      onMessageQueued: () => afterResponse(runJobsSoon),
    }),
    // Inviting Admins, and taking an invitation back.
    invitations: invitationUseCases({
      transaction,
      notifications,
      jobs,
      onMessageQueued: () => afterResponse(runJobsSoon),
    }),
    // The forms as people are shown them: the wording and the terms in them.
    forms,
    // The wording of the forms, as Admin changes it.
    wording,
    // The lists of terms Admin keeps, such as the expertise areas.
    taxonomy: taxonomyUseCases({ transaction }),
    // What Admin reads of the organisations and of the messages.
    directory: directoryUseCases({ transaction, forms }),
    // Host organisations: their details, and who may read them.
    organisations: organisationUseCases({
      transaction,
      notifications,
      jobs,
      onMessageQueued: () => afterResponse(runJobsSoon),
    }),
    // Placements: what Hosts develop and what Admin reviews.
    placements: placementUseCases({
      transaction,
      notifications,
      jobs,
      storage,
      onJobQueued: () => afterResponse(runJobsSoon),
    }),
    // Applications: what Volunteers make, Hosts decide on and Admin reads.
    applications: applicationUseCases({
      transaction,
      notifications,
      jobs,
      onJobQueued: () => afterResponse(runJobsSoon),
      maxActive: config.applications.maxActive,
    }),
    // The fee TravelKind asks of a Volunteer who commits: Admin sets it.
    fees: feeUseCases({ transaction }),
    // What an operator's commands do.
    operator: operatorUseCases({ auth, transaction }),
    // For the `worker` command.
    async startWorker() {
      if (trigger) throw new ConfigError(["JOBS_MODE: the worker runs only in worker mode"]);
      return runWorker({ jobs, handlers, maintainEveryMs: MAINTAIN_EVERY_MS, report });
    },
    // For the trigger's route.
    runJobsOnRequest: createJobTrigger({
      limiter: createRateLimiter(transaction),
      trigger: trigger && {
        secret: trigger.secret,
        run: () => triggeredRun(trigger.run),
      },
    }),
    runJobsSoon,
    queueTestEmail: (to: string) => queueTestEmail({ transaction, notifications, jobs }, to),
    // For the health routes.
    health: createHealthChecks({ database: healthDatabase, report }),
    // Lets work in progress finish and disconnects. Safe to call twice.
    close: () => (closing ??= disconnect()),
  };
}

export type Services = ReturnType<typeof createServices>;
