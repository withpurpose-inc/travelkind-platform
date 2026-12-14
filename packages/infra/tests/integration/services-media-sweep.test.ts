// The wired services sweep the image files nothing uses where files are kept, and
// only there (docs/02 §2, ADR-04).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestApp, TRIGGER_SECRET } from "../../../../tools/test-app";
import { createServices, loadConfig, type Services } from "../../src";

// What the services' maintenance calls, as the sweep.
const sweeps = vi.hoisted(() => ({
  run: vi.fn(async () => {}),
  stop: vi.fn(async () => {}),
  made: vi.fn(),
}));
vi.mock("../../src/jobs/media-sweep", () => ({
  mediaSweep: (...given: unknown[]) => {
    sweeps.made(...given);
    return { run: sweeps.run, stop: sweeps.stop };
  },
}));

let app: Awaited<ReturnType<typeof createTestApp>>;
let services: Services | undefined;

beforeEach(async () => {
  sweeps.run.mockClear();
  sweeps.stop.mockClear();
  sweeps.made.mockClear();
  app = await createTestApp();
});
afterEach(async () => {
  try {
    await services?.close();
  } finally {
    await app.drop();
  }
});

const start = (settings: Readonly<Record<string, string>>) =>
  (services = createServices(
    loadConfig({
      ...app.env,
      JOBS_MODE: "trigger",
      JOB_TRIGGER_SECRET: TRIGGER_SECRET,
      ...settings,
    }),
    { report: vi.fn() },
  ));

describe("the services' sweep of unused image files", () => {
  it("is made with the storage and the image records, and run by a pass of maintenance", async () => {
    const open = start({ STORAGE_PROVIDER: "fake" });
    expect(sweeps.made).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        storage: expect.objectContaining({ list: expect.any(Function) }),
        media: expect.objectContaining({ inUse: expect.any(Function) }),
        transaction: expect.objectContaining({ run: expect.any(Function) }),
      }),
    );
    await expect(open.runJobsOnRequest(`Bearer ${TRIGGER_SECRET}`)).resolves.toBe("ran");
    expect(sweeps.run).toHaveBeenCalledOnce();
  });

  it("is stopped before the services are closed", async () => {
    const open = start({ STORAGE_PROVIDER: "fake" });
    let release = () => {};
    sweeps.stop.mockReturnValueOnce(new Promise<void>((resolve) => (release = resolve)));
    let closed = false;
    const closing = open.close().then(() => (closed = true));
    await vi.waitFor(() => expect(sweeps.stop).toHaveBeenCalledOnce());
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(closed).toBe(false);
    release();
    await closing;
  });

  it("is not made where no files are kept", async () => {
    const open = start({ STORAGE_PROVIDER: "none" });
    await expect(open.runJobsOnRequest(`Bearer ${TRIGGER_SECRET}`)).resolves.toBe("ran");
    expect(sweeps.made).not.toHaveBeenCalled();
    expect(sweeps.run).not.toHaveBeenCalled();
  });
});
