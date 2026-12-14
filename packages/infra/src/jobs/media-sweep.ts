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

export type MediaSweep = Readonly<{
  // Sweeps if it is due and no sweep is going. Resolves once the one going ends.
  run: () => Promise<void>;
  // Ends the one going, if any, between two files, and starts no more. Resolves
  // once it has let go of the storage and the database.
  stop: () => Promise<void>;
}>;

// A sweep to run as often as maintenance does: it does its work when it is due,
// and a failure is reported and tried again at the next one that is due.
export function mediaSweep({
  storage,
  media,
  transaction,
  report,
  now = () => new Date(),
}: Dependencies): MediaSweep {
  let lastStarted: number | undefined;
  let going: Promise<void> | undefined;
  const stopping = new AbortController();
  const sweep = async (at: Date) => {
    try {
      await sweepUnusedMedia(
        { storage, media, transaction },
        new Date(at.getTime() - SWEEP_AFTER_MS),
        stopping.signal,
      );
    } catch (error) {
      report(error as Error);
    } finally {
      going = undefined;
    }
  };
  return {
    run() {
      const at = now();
      const due = lastStarted === undefined || at.getTime() - lastStarted >= SWEEP_EVERY_MS;
      if (due && !going && !stopping.signal.aborted) {
        lastStarted = at.getTime();
        going = sweep(at);
      }
      return going ?? Promise.resolve();
    },
    async stop() {
      stopping.abort();
      await going;
    },
  };
}
