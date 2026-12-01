// A pass of maintenance: the queue's own, and then the app's, which gives up the
// sign-in messages whose jobs the queue can no longer run (docs/02, ADR-08).
import { giveUpAbandoned, type NotificationRepository, type Transaction } from "@travelkind/core";
import type { ManagedJobQueue } from "./managed-queue";
import { QUEUES } from "./queues";
import { reportUndelivered } from "./undelivered";

// A job taken at the last moment may still be running until it expires.
const { retainSeconds, expireAfterSeconds } = QUEUES["email.auth"];
const ABANDONED_AFTER_SECONDS = retainSeconds + expireAfterSeconds;

type Dependencies = Readonly<{
  jobs: ManagedJobQueue;
  transaction: Transaction;
  notifications: Pick<NotificationRepository<string>, "find" | "record" | "queuedOlderThan">;
  report: (error: Error) => void;
}>;

export function withAppMaintenance({ jobs, report, ...records }: Dependencies): ManagedJobQueue {
  return {
    ...jobs,
    async maintain() {
      await jobs.maintain();
      const given = await giveUpAbandoned(records, ABANDONED_AFTER_SECONDS);
      for (const id of given) reportUndelivered(report, id);
    },
  };
}
