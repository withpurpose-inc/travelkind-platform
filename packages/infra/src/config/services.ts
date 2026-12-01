// The app's services, wired to the adapters the settings ask for. Apps get these
// and never the database or an adapter itself (docs/02 §2).
import { rolesOfAccount } from "@travelkind/core";
import {
  createAuthIdentityRepository,
  createContentRepository,
  createDatabase,
  createHealthDatabase,
  createNotificationRepository,
  createRateLimiter,
  createUserRepository,
} from "@travelkind/db";
import { createPgBossJobQueue } from "../adapters/jobs/pg-boss";
import { MAINTENANCE_SECONDS } from "../adapters/jobs/pg-boss/boss";
import { createHealthChecks } from "../health/checks";
import { withAppMaintenance } from "../jobs/maintenance";
import { notificationHandlers } from "../jobs/notification-handlers";
import { queueTestEmail } from "../jobs/test-email";
import { createJobTrigger } from "../jobs/trigger-access";
import { drainSoon, triggeredRun } from "../jobs/triggered-run";
import { runWorker } from "../jobs/worker-run";
import { createMessageRenderer } from "../messages/render";
import { createAuthProvider } from "./auth-provider";
import { createEmailSender } from "./email-sender";
import { ConfigError, type Config } from "./load-config";

// A worker runs maintenance as often as a queue can be gone over.
const MAINTAIN_EVERY_MS = MAINTENANCE_SECONDS * 1000;
// How long a health check waits on the database: well within a monitor's patience.
const HEALTH_ANSWER_MS = 3000;

type Options = Readonly<{
  // Told of what goes wrong away from any request.
  report: (error: Error) => void;
}>;

export function createServices(config: Config, { report }: Options) {
  const reportLoss = (cause: Error) => report(new Error("Database connection lost", { cause }));
  const database = createDatabase({ ...config.database, reportLoss });
  const healthDatabase = createHealthDatabase({
    url: config.database.url,
    answerWithinMs: HEALTH_ANSWER_MS,
    reportLoss,
  });
  const notifications = createNotificationRepository();
  const { transaction } = database;
  const jobs = withAppMaintenance({
    // A pool of its own, as large as the database's.
    jobs: createPgBossJobQueue({ ...config.database, reportError: report }),
    transaction,
    notifications,
    report,
  });
  const handlers = notificationHandlers({
    transaction,
    notifications,
    sender: createEmailSender(config.email),
    render: createMessageRenderer({ transaction, content: createContentRepository() }),
    report,
  });
  // Only in trigger mode.
  const trigger =
    config.jobs.mode === "trigger"
      ? {
          secret: config.jobs.triggerSecret,
          run: { jobs, handlers, runSeconds: config.jobs.runSeconds },
        }
      : undefined;
  const allowedRecipients =
    "allowedRecipients" in config.email ? config.email.allowedRecipients : undefined;
  const auth = createAuthProvider(config, {
    pool: database.pool,
    rolesOf: rolesOfAccount({
      transaction,
      identities: createAuthIdentityRepository(),
      users: createUserRepository(),
    }),
    report,
  });
  let closing: Promise<void> | undefined;

  const disconnect = async () => {
    await jobs.close();
    await Promise.all([database.close(), healthDatabase.close()]);
  };

  return {
    // Signing in, for core's rules.
    auth,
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
    // Call after saving a change that queued a job. A worker needs no telling.
    async runJobsSoon() {
      if (trigger) await drainSoon(trigger.run);
    },
    queueTestEmail: (to: string) =>
      queueTestEmail({ transaction, notifications, jobs, allowedRecipients }, to),
    // For the health routes.
    health: createHealthChecks({ database: healthDatabase, report }),
    // Lets work in progress finish and disconnects. Safe to call twice.
    close: () => (closing ??= disconnect()),
  };
}

export type Services = ReturnType<typeof createServices>;
