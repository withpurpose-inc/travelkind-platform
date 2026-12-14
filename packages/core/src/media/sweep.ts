// Taking out the files no image uses. A removed or replaced image keeps its files
// while a submission may show them (a review, and what was published, stay as
// they were), a removed logo always keeps them, and an upload nobody finished is
// never taken in. What the app does not use is swept from time to time.
import type { ObjectStorage, Transaction } from "../ports";
import type { MediaRepository } from "./repository";
import { MEDIA_FOLDER, readMediaKey } from "./variants";

// How many images are looked up at once.
export const SWEEP_BATCH = 200;

export type Swept = Readonly<{ uploads: number; files: number }>;

type Dependencies = Readonly<{
  storage: ObjectStorage;
  media: Pick<MediaRepository, "inUse">;
  transaction: Transaction;
}>;

type Listed = Readonly<{ key: string; id?: string }>;

// Asked between files whether to end; an AbortSignal answers this.
type Stop = Readonly<{ aborted: boolean }>;

// Files untouched since `before`: a newer one may be an image being kept right
// now, whose record is not saved yet.
async function* idle(storage: ObjectStorage, before: Date, stop?: Stop): AsyncGenerator<Listed> {
  for await (const { key, modifiedAt } of storage.list(MEDIA_FOLDER)) {
    if (stop?.aborted) return;
    const read = readMediaKey(key);
    if (!read || modifiedAt >= before) continue;
    yield read.kind === "file" ? { key, id: read.id } : { key };
  }
}

export async function sweepUnusedMedia(
  { storage, media, transaction }: Dependencies,
  before: Date,
  // Ends the sweep between two files. A later one takes what is left.
  stop?: Stop,
): Promise<Swept> {
  const swept = { uploads: 0, files: 0 };
  let batch: Listed[] = [];

  const clear = async () => {
    const ids = [...new Set(batch.flatMap(({ id }) => (id ? [id] : [])))];
    const used = ids.length
      ? await transaction.run((context) => media.inUse(context, ids))
      : new Set<string>();
    for (const { key, id } of batch) {
      if (stop?.aborted) break;
      if (id && used.has(id)) continue;
      await storage.delete(key);
      swept[id ? "files" : "uploads"]++;
    }
    batch = [];
  };

  for await (const listed of idle(storage, before, stop)) {
    batch.push(listed);
    if (batch.length >= SWEEP_BATCH) await clear();
  }
  await clear();
  return swept;
}
