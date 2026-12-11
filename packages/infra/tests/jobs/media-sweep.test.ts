// The sweep of unused image files, as maintenance calls it.
import { uploadKey, type MediaRepository } from "@travelkind/core";
import { describe, expect, it, vi } from "vitest";
import { createFakeObjectStorage } from "../../src/adapters/storage/fake";
import { createFakeTransaction } from "../../src/adapters/transaction/fake";
import { mediaSweep, SWEEP_AFTER_MS, SWEEP_EVERY_MS } from "../../src/jobs/media-sweep";

const ORG = "11111111-1111-4111-8111-111111111111";
const UPLOAD_ID = "1c1f7a1d-6e4b-4b75-8b4a-4a2d3e5f6a71";
const START = new Date("2030-01-01T00:00:00Z").getTime();

function setUp() {
  let at = START;
  const storage = createFakeObjectStorage({ now: () => new Date(at) });
  const inUse = vi.fn<MediaRepository["inUse"]>(async () => new Set());
  const report = vi.fn<(error: Error) => void>();
  // Each has its own account of when it last ran.
  const sweeper = () =>
    mediaSweep({
      storage,
      media: { inUse },
      transaction: createFakeTransaction(),
      report,
      now: () => new Date(at),
    });
  const sweep = sweeper();
  const pass = (ms: number) => void (at += ms);
  const waiting = () => storage.stat(uploadKey(ORG, UPLOAD_ID));
  const leave = () => storage.write(uploadKey(ORG, UPLOAD_ID), Uint8Array.of(1), "image/png");
  return { sweep, sweeper, pass, waiting, leave, report, storage };
}

describe("the sweep of unused image files", () => {
  it("takes what has been left alone for the time given, to the millisecond, and not what is newer", async () => {
    const { sweeper, pass, waiting, leave } = setUp();
    await leave();
    pass(SWEEP_AFTER_MS - 1);
    await sweeper()();
    expect(await waiting()).toBeDefined();
    pass(1);
    // Left alone for exactly the time: still not older than it.
    await sweeper()();
    expect(await waiting()).toBeDefined();
    pass(1);
    await sweeper()();
    expect(await waiting()).toBeUndefined();
  });

  it("goes through the folder once in the time given, however often it is called", async () => {
    const { sweep, pass, storage } = setUp();
    const list = vi.spyOn(storage, "list");
    await sweep();
    pass(SWEEP_EVERY_MS - 1);
    await sweep();
    await sweep();
    expect(list).toHaveBeenCalledTimes(1);
    pass(1);
    await sweep();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it("reports a failure instead of throwing, and tries again once it is due", async () => {
    const { sweep, pass, report, storage } = setUp();
    const failure = new Error("The storage is away.");
    const list = vi.spyOn(storage, "list").mockImplementationOnce(() => {
      throw failure;
    });
    await expect(sweep()).resolves.toBeUndefined();
    expect(report).toHaveBeenCalledExactlyOnceWith(failure);
    await sweep();
    expect(list).toHaveBeenCalledTimes(1);
    pass(SWEEP_EVERY_MS);
    await sweep();
    expect(list).toHaveBeenCalledTimes(2);
    expect(report).toHaveBeenCalledOnce();
  });

  it("goes by the clock when none is given", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const storage = createFakeObjectStorage();
      const list = vi.spyOn(storage, "list");
      const sweep = mediaSweep({
        storage,
        media: { inUse: async () => new Set() },
        transaction: createFakeTransaction(),
        report: vi.fn(),
      });
      await sweep();
      await sweep();
      expect(list).toHaveBeenCalledTimes(1);
      vi.setSystemTime(Date.now() + SWEEP_EVERY_MS);
      await sweep();
      expect(list).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
