// The sweep of unused image files, as maintenance calls it.
import { uploadKey, variantKey, type MediaRepository } from "@travelkind/core";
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
  return { sweep, sweeper, pass, waiting, leave, report, storage, inUse };
}

describe("the sweep of unused image files", () => {
  it("takes what has been left alone for the time given, to the millisecond, and not what is newer", async () => {
    const { sweeper, pass, waiting, leave } = setUp();
    await leave();
    pass(SWEEP_AFTER_MS - 1);
    await sweeper().run();
    expect(await waiting()).toBeDefined();
    pass(1);
    // Left alone for exactly the time: still not older than it.
    await sweeper().run();
    expect(await waiting()).toBeDefined();
    pass(1);
    await sweeper().run();
    expect(await waiting()).toBeUndefined();
  });

  it("goes through the folder once in the time given, however often it is called", async () => {
    const { sweep, pass, storage } = setUp();
    const list = vi.spyOn(storage, "list");
    await sweep.run();
    pass(SWEEP_EVERY_MS - 1);
    await sweep.run();
    await sweep.run();
    expect(list).toHaveBeenCalledTimes(1);
    pass(1);
    await sweep.run();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it("reports a failure instead of throwing, and tries again once it is due", async () => {
    const { sweep, pass, report, storage } = setUp();
    const failure = new Error("The storage is away.");
    const list = vi.spyOn(storage, "list").mockImplementationOnce(() => {
      throw failure;
    });
    await expect(sweep.run()).resolves.toBeUndefined();
    expect(report).toHaveBeenCalledExactlyOnceWith(failure);
    await sweep.run();
    expect(list).toHaveBeenCalledTimes(1);
    pass(SWEEP_EVERY_MS);
    await sweep.run();
    expect(list).toHaveBeenCalledTimes(2);
    expect(report).toHaveBeenCalledOnce();
  });

  // A sweep held at its look-up of the records, with a file left to delete.
  async function held() {
    const fixture = setUp();
    let release = () => {};
    const reached = new Promise<void>((asked) => {
      fixture.inUse.mockImplementationOnce(() => {
        asked();
        return new Promise((resolve) => (release = () => resolve(new Set())));
      });
    });
    const key = variantKey(UPLOAD_ID, "thumb", "image/png");
    await fixture.storage.write(key, Uint8Array.of(1), "image/png");
    fixture.pass(SWEEP_AFTER_MS + 1);
    const running = fixture.sweep.run();
    await reached;
    const left = () => fixture.storage.stat(key);
    return { ...fixture, running, left, release: () => release() };
  }

  it("has not stopped until the sweep going has ended, which deletes nothing more", async () => {
    const { sweep, running, release, left, report } = await held();
    let stopped = false;
    const stopping = sweep.stop().then(() => (stopped = true));
    await new Promise((resolve) => setImmediate(resolve));
    expect(stopped).toBe(false);
    release();
    await stopping;
    await running;
    expect(await left()).toBeDefined();
    expect(report).not.toHaveBeenCalled();
  });

  it("starts no second sweep while one is going, however long it takes", async () => {
    const { sweep, pass, release, left, storage } = await held();
    const list = vi.spyOn(storage, "list");
    pass(SWEEP_EVERY_MS);
    let ended = false;
    const same = sweep.run().then(() => (ended = true));
    await new Promise((resolve) => setImmediate(resolve));
    expect(ended).toBe(false);
    release();
    await same;
    expect(list).not.toHaveBeenCalled();
    expect(await left()).toBeUndefined();
    // Once it has ended, the next that is due does start.
    await sweep.run();
    expect(list).toHaveBeenCalledOnce();
  });

  it("starts nothing once stopped", async () => {
    const { sweep, pass, storage } = setUp();
    const list = vi.spyOn(storage, "list");
    await sweep.stop();
    await sweep.run();
    pass(SWEEP_EVERY_MS);
    await sweep.run();
    expect(list).not.toHaveBeenCalled();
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
      await sweep.run();
      await sweep.run();
      expect(list).toHaveBeenCalledTimes(1);
      vi.setSystemTime(Date.now() + SWEEP_EVERY_MS);
      await sweep.run();
      expect(list).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
