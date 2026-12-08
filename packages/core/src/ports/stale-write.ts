// A write was based on a row that has changed, or gone, since it was read
// (docs/03). The reader has to look again before trying once more.
export class StaleWriteError extends Error {
  override name = "StaleWriteError";

  constructor() {
    super("The row changed after it was read");
  }
}

// What the work answers, or "stale" when what it read changed before it wrote.
export async function unlessStale<Result>(
  work: Promise<Result>,
): Promise<Result | Readonly<{ outcome: "stale" }>> {
  try {
    return await work;
  } catch (error) {
    if (error instanceof StaleWriteError) return { outcome: "stale" };
    throw error;
  }
}
