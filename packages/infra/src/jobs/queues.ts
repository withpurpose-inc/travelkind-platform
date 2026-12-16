// The queues and their settings (ADR-08). The release step applies them to the
// job queue: nothing else changes a queue.
import { SIGN_IN_CODE } from "@travelkind/core";
import type { QueueSettings } from "./queue-settings";

const MINUTE = 60;
const DAY = 24 * 60 * MINUTE;

// A worker looks for another job only every couple of seconds, so a queue whose
// messages people wait for takes several at once: one at a time, a burst of
// sign-ins or submissions would wait minutes.
const WAITED_FOR = 5;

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
  "email.send": { ...LASTING, atOnce: WAITED_FOR, deadLetter: "email.failed" },
  "email.failed": LASTING,
  // The job holds what signs someone in, so it is tried quickly, waits no longer
  // than a code is of use, and is kept only briefly. No dead letter queue: the
  // user asks for a new code.
  "email.auth": {
    attempts: 3,
    retryDelaySeconds: 10,
    backoff: false,
    expireAfterSeconds: MINUTE,
    retainSeconds: SIGN_IN_CODE.validSeconds,
    deleteAfterSeconds: MINUTE,
    atOnce: WAITED_FOR,
  },
  "fee.due": { ...LASTING, deadLetter: "fee.due.failed" },
  "fee.due.failed": LASTING,
  "media.unpublish": { ...LASTING, deadLetter: "media.unpublish.failed" },
  "media.unpublish.failed": LASTING,
};
