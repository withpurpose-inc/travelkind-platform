// A write was based on a row that has changed, or gone, since it was read
// (docs/03). The reader has to look again before trying once more.
export class StaleWriteError extends Error {
  override name = "StaleWriteError";

  constructor() {
    super("The row changed after it was read");
  }
}
