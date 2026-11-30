// How every use of pg-boss is set up.
import limits from "@travelkind/db/connection-limits";
import { PgBoss } from "pg-boss";

// pg-boss owns this schema. App code never queries it (ADR-08).
export const SCHEMA = "pgboss";

// How long maintenance leaves between its passes over a queue, which remove the
// jobs that are old enough. pg-boss leaves a day, in which a job holding a
// sign-in link would stay.
export const MAINTENANCE_SECONDS = 60;

export type BossSettings = Readonly<{
  url: string;
  // The most connections it opens, apart from the app's own.
  poolSize: number;
  // Hears of what goes wrong in the background, such as a lost connection.
  reportError: (error: Error) => void;
}>;

// pg-boss tells of some failures with a plain object that only looks like an
// error. The log would write "[object Object]" for it, and an error report
// would show no traceback to the failure.
function asError(told: Error | Readonly<{ message: string; stack?: string }>): Error {
  if (told instanceof Error) return told;
  return Object.assign(new Error(told.message), { stack: told.stack });
}

export function createBoss({ url, poolSize, reportError }: BossSettings): PgBoss {
  const boss = new PgBoss({
    ...limits,
    connectionString: url,
    max: poolSize,
    schema: SCHEMA,
    // The release step installs and upgrades the schema, and the app uses no
    // cron schedules. Running maintenance is the worker's job, not the queue's.
    migrate: false,
    supervise: false,
    schedule: false,
    // Read by whoever runs maintenance.
    maintenanceIntervalSeconds: MAINTENANCE_SECONDS,
  });
  // An error event nothing listens to stops the process.
  boss.on("error", (told) => reportError(asError(told)));
  return boss;
}
