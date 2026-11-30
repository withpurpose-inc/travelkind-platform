// Whether messages are failing to leave (ADR-08).
import type { DeliveryWatch } from "./repository";

// A message still queued this long after it was saved counts as stalled. While
// jobs are being run, a message leaves within minutes. A send that keeps failing
// is retried for longer than this before it is given up, and that is worth
// hearing of too.
export const STALLED_AFTER_SECONDS = 15 * 60;

export const isDeliveryStalled = (watch: DeliveryWatch): Promise<boolean> =>
  watch.hasQueuedFor(STALLED_AFTER_SECONDS);
