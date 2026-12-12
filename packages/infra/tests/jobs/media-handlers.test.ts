// What the media jobs do with what they carry. The rules behind them are tested
// in packages/core.
import { describe, expect, it, vi } from "vitest";
import { createFakeTransaction } from "../../src/adapters/transaction/fake";
import { mediaHandlers } from "../../src/jobs/media-handlers";

const unshare = vi.hoisted(() => vi.fn(async () => {}));
vi.mock(import("@travelkind/core"), async (importOriginal) => ({
  ...(await importOriginal()),
  unsharePublicly: unshare,
}));

function setUp() {
  const work = { transaction: createFakeTransaction(), placements: {} as never };
  const report = vi.fn<(error: Error) => void>();
  return { work, report, handlers: mediaHandlers({ ...work, report }) };
}
const job = { data: { placementId: "p1" }, lastAttempt: false };

describe("the media.unpublish job", () => {
  it("takes back the public copies of the placement it names", async () => {
    const { handlers, work, report } = setUp();
    await handlers["media.unpublish"]?.(job);
    expect(unshare).toHaveBeenCalledExactlyOnceWith(work, "p1");
    expect(report).not.toHaveBeenCalled();
  });

  it("fails with the removal, to be run again", async () => {
    unshare.mockRejectedValueOnce(new Error("no answer"));
    await expect(setUp().handlers["media.unpublish"]?.(job)).rejects.toThrow("no answer");
  });
});

describe("the media.unpublish.failed job", () => {
  it("reports the placement whose images are still public", async () => {
    const { handlers, report } = setUp();
    unshare.mockClear();
    await handlers["media.unpublish.failed"]?.(job);
    expect(report.mock.calls.map(([error]) => error.message)).toEqual([
      "Public images of placement p1 were not removed",
    ]);
    expect(unshare).not.toHaveBeenCalled();
  });
});
