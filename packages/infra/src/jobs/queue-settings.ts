// How each queue treats a job that fails (ADR-08).
import type { QueueName } from "@travelkind/core";

export type QueueSettings = Readonly<
  Record<
    QueueName,
    Readonly<{
      // Runs in total, the first one included.
      attempts: number;
      // Takes the jobs whose attempts ran out, with the same data.
      deadLetter?: QueueName;
    }>
  >
>;
