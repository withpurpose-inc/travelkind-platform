// The queues and their settings (ADR-08). The release step applies them to the
// job queue: nothing else changes a queue.
import type { QueueSettings } from "./queue-settings";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// Work that must not be lost. Five attempts spread over a quarter of an hour or
// more, and a job waits long enough to ride out an outage.
const LASTING = {
  attempts: 5,
  retryDelaySeconds: MINUTE,
  backoff: true,
  expireAfterSeconds: 2 * MINUTE,
  retainSeconds: 30 * DAY,
  deleteAfterSeconds: 7 * DAY,
} as const;

export const QUEUES: QueueSettings = {
  "email.send": { ...LASTING, deadLetter: "email.failed" },
  "email.failed": LASTING,
  // The job holds a link that signs someone in, so it is tried quickly and kept
  // only briefly. No dead letter queue: the user asks for a new link.
  "email.auth": {
    attempts: 3,
    retryDelaySeconds: 10,
    backoff: false,
    expireAfterSeconds: MINUTE,
    retainSeconds: HOUR,
    deleteAfterSeconds: MINUTE,
  },
  "fee.due": { ...LASTING, deadLetter: "fee.due.failed" },
  "fee.due.failed": LASTING,
};
