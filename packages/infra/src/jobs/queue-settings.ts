// How each queue treats its jobs (ADR-08).
import type { QueueName } from "@travelkind/core";

export type QueueSettings = Readonly<
  Record<
    QueueName,
    Readonly<{
      // Runs in total, the first one included.
      attempts: number;
      // The wait before another attempt.
      retryDelaySeconds: number;
      // Whether that wait about doubles with each failure.
      backoff: boolean;
      // A job running for longer counts as failed.
      expireAfterSeconds: number;
      // A job still waiting this long after it became due is dropped.
      retainSeconds: number;
      // How long a job is kept once it has succeeded or failed for good.
      // Maintenance then removes it on its next pass.
      deleteAfterSeconds: number;
      // How many of its jobs one worker process handles at once: one when not
      // given. A worker looks again only every couple of seconds, so a queue
      // that people wait on needs more.
      atOnce?: number;
      // Takes the jobs whose attempts ran out, with the same data.
      deadLetter?: QueueName;
    }>
  >
>;
