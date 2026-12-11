// Sweeping the image files nothing uses (docs/02 §2, media). A pass of maintenance
// comes about every minute, and gone through the whole folder that often it would
// cost the storage far more than it frees: this does it every few hours.
import {
  sweepUnusedMedia,
  type MediaRepository,
  type ObjectStorage,
  type Transaction,
} from "@travelkind/core";

const HOUR_MS = 60 * 60 * 1000;
// How often the folder is gone through.
export const SWEEP_EVERY_MS = 6 * HOUR_MS;
// How long a file must have been left alone before it can be swept. An image is
// kept within minutes of its upload (a link lasts a quarter of an hour), so a day
// leaves room for any delay between the files and the record.
export const SWEEP_AFTER_MS = 24 * HOUR_MS;

type Dependencies = Readonly<{
  storage: ObjectStorage;
  media: Pick<MediaRepository, "inUse">;
  transaction: Transaction;
  report: (error: Error) => void;
  now?: () => Date;
}>;

// A sweep to call as often as maintenance runs: it does its work when it is due,
// and a failure is reported and tried again at the next one that is due.
export function mediaSweep({
  storage,
  media,
  transaction,
  report,
  now = () => new Date(),
}: Dependencies): () => Promise<void> {
  let lastStarted: number | undefined;
  return async () => {
    const at = now();
    if (lastStarted !== undefined && at.getTime() - lastStarted < SWEEP_EVERY_MS) return;
    lastStarted = at.getTime();
    try {
      await sweepUnusedMedia(
        { storage, media, transaction },
        new Date(at.getTime() - SWEEP_AFTER_MS),
      );
    } catch (error) {
      report(error as Error);
    }
  };
}
