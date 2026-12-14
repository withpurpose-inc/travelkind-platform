// A pass of maintenance: the queue's own, and then the app's, which gives up the
// sign-in messages whose jobs the queue can no longer run (docs/02, ADR-08) and
// removes the rate limit's counts that are of no use any more, and sweeps the
// image files nothing uses.
import {
  giveUpAbandoned,
  SIGN_IN_RATE_LIMITS,
  type NotificationRepository,
  type RateLimit,
  type RateLimitCleanup,
  type Transaction,
} from "@travelkind/core";
import type { ManagedJobQueue } from "./managed-queue";
import type { MediaSweep } from "./media-sweep";
import { QUEUES } from "./queues";
import { TRIGGER_LIMIT } from "./trigger-access";
import { reportUndelivered } from "./undelivered";

// A job taken at the last moment may still be running until it expires.
const { retainSeconds, expireAfterSeconds } = QUEUES["email.auth"];
const ABANDONED_AFTER_SECONDS = retainSeconds + expireAfterSeconds;

// A count is of use until the longest window there is has passed.
const LIMITS: ReadonlyArray<RateLimit> = [
  TRIGGER_LIMIT,
  ...Object.values(SIGN_IN_RATE_LIMITS).flatMap((step) => Object.values(step)),
];
export const RATE_LIMIT_RETAIN_SECONDS = Math.max(
  ...LIMITS.map(({ windowSeconds }) => windowSeconds),
);

type Dependencies = Readonly<{
  jobs: ManagedJobQueue;
  transaction: Transaction;
  notifications: Pick<NotificationRepository<string>, "find" | "record" | "queuedOlderThan">;
  rateLimits: RateLimitCleanup;
  // Takes out the files no image uses, when it is due. None where no files are kept.
  // It reports its own failures.
  sweepMedia?: MediaSweep;
  report: (error: Error) => void;
}>;

export function withAppMaintenance({
  jobs,
  report,
  rateLimits,
  sweepMedia,
  ...records
}: Dependencies): ManagedJobQueue {
  return {
    ...jobs,
    async maintain() {
      await jobs.maintain();
      const given = await giveUpAbandoned(records, ABANDONED_AFTER_SECONDS);
      for (const id of given) reportUndelivered(report, id);
      await rateLimits.removeOlderThan(RATE_LIMIT_RETAIN_SECONDS);
      // Not waited for: a long sweep must not hold up the jobs that follow a pass.
      void sweepMedia?.run();
    },
    async close() {
      // The sweep reads the database, which is closed once this has ended.
      await Promise.all([sweepMedia?.stop(), jobs.close()]);
    },
  };
}
